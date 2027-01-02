import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  createGitHubChangesetAdapter,
  createGitLabChangesetAdapter,
  createLocalGitChangesetAdapter,
  evaluateChangeset,
  resolveDefaultLocalBaseRef,
  type ChangesetInput,
} from '#changeset/index.ts';
import { validateConditionalBodySections } from '#pr/conditionalBodySections.ts';
import { createGitHubAppTokenProvider } from '#tracker/index.ts';
import { PROVIDER_DEFAULTS } from '#tracker/providerDefaults.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { formatCompactChangeset } from '../core/compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag, parseRepoSlug } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const CHANGESET_PROVIDER = Object.freeze({ GITLAB_MR: 'gitlab-mr', GITHUB_PR: 'github-pr', LOCAL_GIT: 'local-git' } as const);

const readInlineMetadata = (event: GovernanceCliEvent, rootDir: string): ChangesetInput => {
  const bodyFile = getOptionalFlag(event.flags, GOV_CLI_FLAG.BODY_FILE);
  const body = bodyFile
    ? fs.readFileSync(path.resolve(rootDir, bodyFile), 'utf8')
    : (getOptionalFlag(event.flags, GOV_CLI_FLAG.BODY)
      ?? event.services.resolveEnv('CHANGESET_BODY')
      ?? event.services.resolveEnv('CI_MERGE_REQUEST_DESCRIPTION')
      ?? event.services.resolveEnv('PR_BODY')
      ?? '');

  const title = getOptionalFlag(event.flags, GOV_CLI_FLAG.TITLE)
    ?? event.services.resolveEnv('CHANGESET_TITLE')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_TITLE')
    ?? event.services.resolveEnv('PR_TITLE')
    ?? '';

  const author = getOptionalFlag(event.flags, GOV_CLI_FLAG.AUTHOR)
    ?? event.services.resolveEnv('CHANGESET_AUTHOR')
    ?? event.services.resolveEnv('GITLAB_USER_LOGIN')
    ?? event.services.resolveEnv('PR_AUTHOR');

  const headBranch = getOptionalFlag(event.flags, GOV_CLI_FLAG.HEAD_BRANCH)
    ?? event.services.resolveEnv('CHANGESET_HEAD_BRANCH')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_SOURCE_BRANCH_NAME')
    ?? event.services.resolveEnv('PR_HEAD_BRANCH');

  return {
    title, body,
    ...(author === undefined ? {} : { author }),
    ...(headBranch === undefined ? {} : { headBranch }),
    labels: getCsvFlag(event.flags, GOV_CLI_FLAG.LABELS) ?? [],
  };
};

/** Handles canonical `build-once-gov check-changeset` across GitHub PRs, GitLab MRs, and local git diffs. */
export const handleCheckChangeset = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const policy = loaded.config.changesetPolicy;

  const providerFlag = getOptionalFlag(event.flags, GOV_CLI_FLAG.PROVIDER);
  const projectFlag = getOptionalFlag(event.flags, GOV_CLI_FLAG.PROJECT) ?? event.services.resolveEnv('CI_PROJECT_PATH');
  const mrFlag = getOptionalNumberFlag(event.flags, GOV_CLI_FLAG.MR) ?? (event.services.resolveEnv('CI_MERGE_REQUEST_IID') ? Number(event.services.resolveEnv('CI_MERGE_REQUEST_IID')) : undefined);

  const repoFlag = getOptionalFlag(event.flags, GOV_CLI_FLAG.REPO);
  const prNum = getOptionalNumberFlag(event.flags, GOV_CLI_FLAG.PR);
  const baseFlag = getOptionalFlag(event.flags, GOV_CLI_FLAG.BASE);
  const hasBodyFile = getOptionalFlag(event.flags, GOV_CLI_FLAG.BODY_FILE) !== undefined;

  let resolvedBaseRef = baseFlag;
  let provider = providerFlag
    ?? (projectFlag && mrFlag !== undefined ? CHANGESET_PROVIDER.GITLAB_MR : repoFlag && prNum !== undefined ? CHANGESET_PROVIDER.GITHUB_PR : baseFlag ? CHANGESET_PROVIDER.LOCAL_GIT : undefined);

  if (!provider && hasBodyFile) {
    const gitState = resolveDefaultLocalBaseRef(rootDir);
    if (gitState.isGitRepo) {
      if (gitState.baseRef) {
        provider = CHANGESET_PROVIDER.LOCAL_GIT;
        resolvedBaseRef = gitState.baseRef;
      } else if (gitState.currentBranch !== 'main' && gitState.currentBranch !== 'master') {
        return createGovFailure('Missing Base Ref', 'check-changeset --body-file on a branched git repository requires --base <gitRef> when origin/main and main cannot be resolved.', HTTP_STATUS.UNPROCESSABLE_ENTITY);
      }
    }
  }

  let input: ChangesetInput;

  if (provider === CHANGESET_PROVIDER.GITLAB_MR) {
    if (!projectFlag || mrFlag === undefined || !Number.isFinite(mrFlag)) {
      return createGovFailure('Missing GitLab Flags', 'gitlab-mr requires --project <group/repo> and --mr <iid>.', HTTP_STATUS.BAD_REQUEST);
    }

    const token = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN) ?? event.services.resolveEnv('GITLAB_TOKEN') ?? event.services.resolveEnv('CI_JOB_TOKEN');
    const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.GITLAB_URL) ?? event.services.resolveEnv('CI_API_V4_URL') ?? PROVIDER_DEFAULTS.gitlabApiBaseUrl;
    const adapter = createGitLabChangesetAdapter({ ...(token === undefined ? {} : { token }), apiBaseUrl });
    input = await adapter.getChangeset({ provider: CHANGESET_PROVIDER.GITLAB_MR, projectPath: projectFlag, iid: mrFlag });
  } else if (provider === CHANGESET_PROVIDER.GITHUB_PR) {
    if (!repoFlag || prNum === undefined) {
      return createGovFailure('Missing GitHub Flags', 'github-pr requires --repo <owner/repo> and --pr <num>.', HTTP_STATUS.BAD_REQUEST);
    }

    const parsed = parseRepoSlug(repoFlag);
    if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoFlag}".`, HTTP_STATUS.BAD_REQUEST);

    const apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? loaded.config.ticketSync.apiBaseUrl;
    const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
    const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv('GOV_APP_ID');
    const appKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');

    const getToken = !explicitToken && appId && appKey ? createGitHubAppTokenProvider({ appId, privateKeyPem: appKey, apiBaseUrl }) : undefined;
    const token = explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');
    const adapter = createGitHubChangesetAdapter({
      ...(token === undefined ? {} : { token }),
      ...(getToken === undefined ? {} : { getToken }),
      apiBaseUrl,
    });

    input = await adapter.getChangeset({ provider: CHANGESET_PROVIDER.GITHUB_PR, owner: parsed.owner, repo: parsed.repo, number: prNum });
  } else if (provider === CHANGESET_PROVIDER.LOCAL_GIT) {
    const inline = readInlineMetadata(event, rootDir);
    const adapter = createLocalGitChangesetAdapter({
      cwd: rootDir,
      title: inline.title,
      body: inline.body,
      ...(inline.author === undefined ? {} : { author: inline.author }),
      ...(inline.labels === undefined ? {} : { labels: inline.labels }),
    });
    input = await adapter.getChangeset({ provider: CHANGESET_PROVIDER.LOCAL_GIT, baseRef: resolvedBaseRef ?? CLI_DEFAULTS.baseRef, headRef: getOptionalFlag(event.flags, GOV_CLI_FLAG.HEAD) ?? CLI_DEFAULTS.headRef });
  } else {
    input = readInlineMetadata(event, rootDir);
  }

  const effectivePolicy = event.flags[GOV_CLI_FLAG.NO_TICKET_REQUIRED]
    ? { ...policy, ticketPolicy: { ...policy.ticketPolicy, required: false } }
    : policy;
  const baseReport = evaluateChangeset({ ...input, rootDir: input.rootDir ?? rootDir }, effectivePolicy);
  const conditional = validateConditionalBodySections(input.body, { changedPaths: (input.changedFiles ?? []).map((file) => file.path), labels: input.labels ?? [] }, loaded.config.conditionalPrBodySections ?? []);
  const report = { ...baseReport, ok: baseReport.ok && conditional.ok, findings: [...baseReport.findings, ...conditional.findings.map(({ code, severity, message }) => ({ code, severity, message }))] };
  const rawText = event.flags[GOV_CLI_FLAG.COMPACT] ? formatCompactChangeset(report) : undefined;

  if (!report.ok) return createGovFailure('Changeset Gate Failed', 'Changeset failed governance policy checks.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  return createGovSuccess('Changeset governance gate passed', report, HTTP_STATUS.OK, rawText);
};
