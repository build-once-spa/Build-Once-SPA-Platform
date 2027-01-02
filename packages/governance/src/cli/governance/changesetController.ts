import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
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
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const readInlineMetadata = (event: GovernanceCliEvent, rootDir: string): ChangesetInput => {
  const bodyFile = getOptionalFlag(event.flags, 'body-file');
  const body = bodyFile
    ? fs.readFileSync(path.resolve(rootDir, bodyFile), 'utf8')
    : (getOptionalFlag(event.flags, 'body')
      ?? event.services.resolveEnv('CHANGESET_BODY')
      ?? event.services.resolveEnv('CI_MERGE_REQUEST_DESCRIPTION')
      ?? event.services.resolveEnv('PR_BODY')
      ?? '');

  const title = getOptionalFlag(event.flags, 'title')
    ?? event.services.resolveEnv('CHANGESET_TITLE')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_TITLE')
    ?? event.services.resolveEnv('PR_TITLE')
    ?? '';
  const author = getOptionalFlag(event.flags, 'author')
    ?? event.services.resolveEnv('CHANGESET_AUTHOR')
    ?? event.services.resolveEnv('GITLAB_USER_LOGIN')
    ?? event.services.resolveEnv('PR_AUTHOR');

  const headBranch = getOptionalFlag(event.flags, 'head-branch')
    ?? event.services.resolveEnv('CHANGESET_HEAD_BRANCH')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_SOURCE_BRANCH_NAME')
    ?? event.services.resolveEnv('PR_HEAD_BRANCH');

  return {
    title, body,
    ...(author === undefined ? {} : { author }),
    ...(headBranch === undefined ? {} : { headBranch }),
    labels: getCsvFlag(event.flags, 'labels') ?? [],
  };
};

/** Handles canonical `build-once-gov check-changeset` across GitHub PRs, GitLab MRs, and local git diffs. */
export const handleCheckChangeset = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const policy = loaded.config.changesetPolicy;

  const providerFlag = getOptionalFlag(event.flags, 'provider');
  const projectFlag = getOptionalFlag(event.flags, 'project') ?? event.services.resolveEnv('CI_PROJECT_PATH');
  const mrFlag = getOptionalNumberFlag(event.flags, 'mr') ?? (event.services.resolveEnv('CI_MERGE_REQUEST_IID') ? Number(event.services.resolveEnv('CI_MERGE_REQUEST_IID')) : undefined);

  const repoFlag = getOptionalFlag(event.flags, 'repo');
  const prNum = getOptionalNumberFlag(event.flags, 'pr');
  const baseFlag = getOptionalFlag(event.flags, 'base');
  const hasBodyFile = getOptionalFlag(event.flags, 'body-file') !== undefined;

  let resolvedBaseRef = baseFlag;
  let provider = providerFlag
    ?? (projectFlag && mrFlag !== undefined ? 'gitlab-mr' : repoFlag && prNum !== undefined ? 'github-pr' : baseFlag ? 'local-git' : undefined);

  if (!provider && hasBodyFile) {
    const gitState = resolveDefaultLocalBaseRef(rootDir);
    if (gitState.isGitRepo) {
      if (gitState.baseRef) {
        provider = 'local-git';
        resolvedBaseRef = gitState.baseRef;
      } else if (gitState.currentBranch !== 'main' && gitState.currentBranch !== 'master') {
        return createGovFailure(
          'Missing Base Ref',
          'check-changeset --body-file on a branched git repository requires --base <gitRef> when origin/main and main cannot be resolved.',
          HTTP_STATUS.UNPROCESSABLE_ENTITY,
        );
      }
    }
  }

  let input: ChangesetInput;

  if (provider === 'gitlab-mr') {
    if (!projectFlag || mrFlag === undefined || !Number.isFinite(mrFlag)) {
      return createGovFailure('Missing GitLab Flags', 'gitlab-mr requires --project <group/repo> and --mr <iid>.', HTTP_STATUS.BAD_REQUEST);
    }

    const token = getOptionalFlag(event.flags, 'token') ?? event.services.resolveEnv('GITLAB_TOKEN') ?? event.services.resolveEnv('CI_JOB_TOKEN');
    const apiBaseUrl = getOptionalFlag(event.flags, 'gitlab-url') ?? event.services.resolveEnv('CI_API_V4_URL') ?? PROVIDER_DEFAULTS.gitlabApiBaseUrl;
    const adapter = createGitLabChangesetAdapter({ ...(token === undefined ? {} : { token }), apiBaseUrl });
    input = await adapter.getChangeset({ provider: 'gitlab-mr', projectPath: projectFlag, iid: mrFlag });
  } else if (provider === 'github-pr') {
    if (!repoFlag || prNum === undefined) {
      return createGovFailure('Missing GitHub Flags', 'github-pr requires --repo <owner/repo> and --pr <num>.', HTTP_STATUS.BAD_REQUEST);
    }

    const parsed = parseRepoSlug(repoFlag);
    if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoFlag}".`, HTTP_STATUS.BAD_REQUEST);

    const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? loaded.config.ticketSync.apiBaseUrl;
    const explicitToken = getOptionalFlag(event.flags, 'token');
    const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
    const appKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');

    const getToken = !explicitToken && appId && appKey ? createGitHubAppTokenProvider({ appId, privateKeyPem: appKey, apiBaseUrl }) : undefined;
    const token = explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');
    const adapter = createGitHubChangesetAdapter({
      ...(token === undefined ? {} : { token }),
      ...(getToken === undefined ? {} : { getToken }),
      apiBaseUrl,
    });

    input = await adapter.getChangeset({ provider: 'github-pr', owner: parsed.owner, repo: parsed.repo, number: prNum });
  } else if (provider === 'local-git') {
    const inline = readInlineMetadata(event, rootDir);
    const adapter = createLocalGitChangesetAdapter({
      cwd: rootDir,
      title: inline.title,
      body: inline.body,
      ...(inline.author === undefined ? {} : { author: inline.author }),
      ...(inline.labels === undefined ? {} : { labels: inline.labels }),
    });
    input = await adapter.getChangeset({ provider: 'local-git', baseRef: resolvedBaseRef ?? CLI_DEFAULTS.baseRef, headRef: getOptionalFlag(event.flags, 'head') ?? CLI_DEFAULTS.headRef });
  } else {
    input = readInlineMetadata(event, rootDir);
  }

  const effectivePolicy = event.flags['no-ticket-required']
    ? { ...policy, ticketPolicy: { ...policy.ticketPolicy, required: false } }
    : policy;
  const baseReport = evaluateChangeset({ ...input, rootDir: input.rootDir ?? rootDir }, effectivePolicy);
  const conditional = validateConditionalBodySections(input.body, { changedPaths: (input.changedFiles ?? []).map((file) => file.path), labels: input.labels ?? [] }, loaded.config.conditionalPrBodySections ?? []);
  const report = { ...baseReport, ok: baseReport.ok && conditional.ok, findings: [...baseReport.findings, ...conditional.findings.map(({ code, severity, message }) => ({ code, severity, message }))] };
  const rawText = event.flags['compact'] ? formatCompactChangeset(report) : undefined;

  if (!report.ok) {
    return createGovFailure('Changeset Gate Failed', 'Changeset failed governance policy checks.', HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess('Changeset governance gate passed', report, HTTP_STATUS.OK, rawText);
};
