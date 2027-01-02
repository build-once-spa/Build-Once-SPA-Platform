import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import type { PrGateInput } from '#pr/prGate.ts';
import { createGitHubAppTokenProvider, type IssueTrackerAdapter } from '#tracker/index.ts';
import { formatCompactPr } from '../core/compactFormatter.ts';
import {
  getCsvFlag,
  getOptionalFlag,
  getOptionalNumberFlag,
  parseRepoSlug,
} from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import { handleCheckChangeset } from '../governance/changesetController.ts';

/** Builds an `IssueTrackerAdapter` from CLI flags or returns an injected test adapter. */
export const buildTrackerAdapter = (
  event: GovernanceCliEvent,
  cfg: ResolvedGovernanceConfig['ticketSync'],
): IssueTrackerAdapter => {
  if (event.services.trackerAdapter) return event.services.trackerAdapter;

  const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
  const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv(GOV_ENV_VAR.APP_ID);
  const appPrivateKey = event.services.resolveEnv(GOV_ENV_VAR.APP_PRIVATE_KEY);

  const getToken =
    !explicitToken && appId && appPrivateKey
      ? createGitHubAppTokenProvider({
        appId,
        privateKeyPem: appPrivateKey,
        apiBaseUrl,
        timeoutMs: cfg.timeoutMs,
      })
      : undefined;

  const token =
    explicitToken ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');

  return event.services.createGitHubTrackerAdapter({
    ...(token === undefined ? {} : { token }),
    ...(getToken === undefined ? {} : { getToken }),
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  });
};

/** Handles deprecated `build-once-gov check-pr` while delegating live `--repo --pr` calls to `check-changeset`. */
export const handleCheckPr = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const repoFlag = getOptionalFlag(event.flags, 'repo');
  const prNum = getOptionalNumberFlag(event.flags, 'pr');
  if (repoFlag && prNum !== undefined && !event.services.trackerAdapter) {
    return handleCheckChangeset(event);
  }

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG),
  );
  const policy = loaded.config.prPolicy;

  let input: PrGateInput;

  if (repoFlag && prNum !== undefined) {
    const parsed = parseRepoSlug(repoFlag);
    if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoFlag}".`, HTTP_STATUS.BAD_REQUEST);

    const adapter = buildTrackerAdapter(event, loaded.config.ticketSync);
    const pr = await adapter.getPullRequest({
      owner: parsed.owner,
      repo: parsed.repo,
      number: prNum,
    });
    input = {
      title: pr.title,
      body: pr.body,
      author: pr.author,
      headBranch: pr.headBranch,
      labels: pr.labels,
      linkedIssueRefs: pr.linkedIssueRefs,
    };
  } else {
    const bodyFile = getOptionalFlag(event.flags, 'body-file');
    const body = bodyFile
      ? fs.readFileSync(path.resolve(rootDir, bodyFile), 'utf8')
      : (getOptionalFlag(event.flags, 'body') ?? event.services.resolveEnv('PR_BODY') ?? '');
    const title = getOptionalFlag(event.flags, 'title') ?? event.services.resolveEnv('PR_TITLE') ?? '';
    const author = getOptionalFlag(event.flags, 'author') ?? event.services.resolveEnv('PR_AUTHOR');
    const headBranch = getOptionalFlag(event.flags, 'head-branch') ?? event.services.resolveEnv('PR_HEAD_BRANCH');

    input = {
      title,
      body,
      ...(author === undefined ? {} : { author }),
      ...(headBranch === undefined ? {} : { headBranch }),
      labels: getCsvFlag(event.flags, 'labels') ?? [],
    };
  }

  const effectivePolicy = event.flags['no-ticket-required']
    ? { ...policy, ticketPolicy: { ...policy.ticketPolicy, required: false } }
    : policy;
  const report = event.services.evaluatePullRequest(input, effectivePolicy);
  const rawText = event.flags['compact'] ? formatCompactPr(report) : undefined;

  if (!report.ok) {
    return createGovFailure('PR Gate Failed', 'Pull request failed governance policy checks.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess('PR governance gate passed', report, HTTP_STATUS.OK, rawText);
};
