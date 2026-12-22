import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import type { PrGateInput } from '../pr/prGate.ts';
import { formatRepoHygieneMarkdown } from '../tracker/auditRepoHygiene.ts';
import { formatDriftAuditMarkdown } from '../tracker/auditTicketDrift.ts';
import { reconcileRepositoryTicketsAndBoards } from '../tracker/boardReconciler.ts';
import { createGitHubAppTokenProvider } from '../tracker/githubAppAuth.ts';
import type { IssueTrackerAdapter } from '../tracker/types.ts';
import { parseWorkItemRef, syncParentWorkItem } from '../tracker/workItemRefs.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag, parseRepoSlug } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import { createTaskTrackerFromCli } from './taskTrackerFactory.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

function buildTrackerAdapter(
  event: GovernanceCliEvent,
  cfg: ResolvedGovernanceConfig['ticketSync'],
): IssueTrackerAdapter {
  if (event.services.trackerAdapter) return event.services.trackerAdapter;

  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, 'token');
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appPrivateKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');

  const getToken =
    !explicitToken && appId && appPrivateKey
      ? createGitHubAppTokenProvider({ appId, privateKeyPem: appPrivateKey, apiBaseUrl, timeoutMs: cfg.timeoutMs })
      : undefined;

  const token =
    explicitToken ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');

  return event.services.createGitHubTrackerAdapter({
    token,
    getToken,
    apiBaseUrl,
    graphqlUrl: cfg.graphqlUrl,
    timeoutMs: cfg.timeoutMs,
  });
}

export async function handleCheckPr(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const policy = loaded.config.prPolicy;

  const repoFlag = getOptionalFlag(event.flags, 'repo');
  const prNum = getOptionalNumberFlag(event.flags, 'pr');
  let input: PrGateInput;

  if (repoFlag && prNum !== undefined) {
    const parsed = parseRepoSlug(repoFlag);
    if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoFlag}".`, 400);

    const adapter = buildTrackerAdapter(event, loaded.config.ticketSync);
    const pr = await adapter.getPullRequest({ owner: parsed.owner, repo: parsed.repo, number: prNum });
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

    input = {
      title,
      body,
      author: getOptionalFlag(event.flags, 'author') ?? event.services.resolveEnv('PR_AUTHOR'),
      headBranch: getOptionalFlag(event.flags, 'head-branch') ?? event.services.resolveEnv('PR_HEAD_BRANCH'),
      labels: getCsvFlag(event.flags, 'labels') ?? [],
    };
  }

  const effectivePolicy = event.flags['no-ticket-required']
    ? { ...policy, ticketPolicy: { ...policy.ticketPolicy, required: false } }
    : policy;
  const report = event.services.evaluatePullRequest(input, effectivePolicy);

  if (!report.ok) {
    return createGovFailure('PR Gate Failed', 'Pull request failed governance policy checks.', 422, report);
  }

  return createGovSuccess('PR governance gate passed', report);
}

function resolveMutationAuth(
  event: GovernanceCliEvent,
  cfg: ResolvedGovernanceConfig['ticketSync'],
) {
  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, 'token');
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');

  const getToken = !explicitToken && appId && appKey
    ? createGitHubAppTokenProvider({ appId, privateKeyPem: appKey, apiBaseUrl, timeoutMs: cfg.timeoutMs })
    : undefined;
  const fallbackToken = explicitToken ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GH_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');

  return { token: getToken ? undefined : fallbackToken, fallbackToken, getToken, apiBaseUrl, graphqlUrl: cfg.graphqlUrl, timeoutMs: cfg.timeoutMs };
}

export async function handleSyncParentIssue(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const workItemFlag = getOptionalFlag(event.flags, 'work-item');
  const reposCsv = getCsvFlag(event.flags, 'repos');
  const repoSlug = getOptionalFlag(event.flags, 'repo');

  if (reposCsv && reposCsv.length > 0) {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const auth = resolveMutationAuth(event, loaded.config.ticketSync);

    const report = await reconcileRepositoryTicketsAndBoards({
      repos: reposCsv, reconcileBoards: Boolean(event.flags['reconcile-boards']), dryRun: Boolean(event.flags['dry-run']),
      policy: loaded.config.ticketSync, ...auth,
    });
    return createGovSuccess(`Reconciled ${report.epicsSynced.length} Epic(s) and ${report.leafItemsReconciled} leaf item(s)`, report);
  }

  if (workItemFlag) {
    const parsedRepo = repoSlug ? parseRepoSlug(repoSlug) : null;
    const ref = parseWorkItemRef(workItemFlag, parsedRepo ?? undefined);
    if (!ref) return createGovFailure('Invalid Work Item', `Cannot parse work item "${workItemFlag}".`, 400);

    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const built = createTaskTrackerFromCli(event, loaded.config.ticketSync, ref.provider);
    if (built.error || !built.adapter) return built.error!;

    const result = await syncParentWorkItem(built.adapter, ref, loaded.config.ticketSync, Boolean(event.flags['dry-run']));
    return createGovSuccess(result.summary, result);
  }

  const issueNum = getOptionalNumberFlag(event.flags, 'issue');
  if (!repoSlug || issueNum === undefined) {
    return createGovFailure('Missing Required Flag', 'sync-parent-issue requires --repo <owner/repo> --issue <num>, --repos <o/r,...>, or --work-item <PROJ-123>.', 400);
  }

  const parsed = parseRepoSlug(repoSlug);
  if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoSlug}".`, 400);

  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const adapter = buildTrackerAdapter(event, loaded.config.ticketSync);
  const mutationAuth = event.services.trackerAdapter ? undefined : resolveMutationAuth(event, loaded.config.ticketSync);

  const result = await event.services.syncParentIssue(
    adapter,
    { owner: parsed.owner, repo: parsed.repo, number: issueNum },
    loaded.config.ticketSync,
    Boolean(event.flags['dry-run']),
    mutationAuth,
  );

  return createGovSuccess(result.summary, result);
}

export async function handleAuditTicketDrift(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  if (repos.length === 0) {
    return createGovFailure('Missing Required Flag', 'audit-ticket-drift requires --repos <owner/repo,...>.', 400);
  }

  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const lookbackDays =
    getOptionalNumberFlag(event.flags, 'lookback-days') ??
    loaded.config.ticketSync.driftAudit.lookbackDays;

  const adapter = buildTrackerAdapter(event, loaded.config.ticketSync);
  const report = await event.services.auditTicketDrift(
    adapter,
    repos,
    loaded.config.prPolicy.ticketPolicy,
    { ...loaded.config.ticketSync.driftAudit, lookbackDays },
  );

  const format = getOptionalFlag(event.flags, 'format') ?? 'json';
  const rawText = format === 'markdown' ? formatDriftAuditMarkdown(report) : undefined;

  if (!report.ok) {
    return createGovFailure(
      'Ticket Drift Detected',
      `Detected ${report.anomalies.length} ticket drift anomaly(ies).`,
      422,
      report,
      rawText,
    );
  }

  return createGovSuccess('Zero ticket drift anomalies detected', report, 200, rawText);
}

/** Audits repositories for uniform `delete_branch_on_merge=true` and `Protect main` ruleset hygiene (`PM-004`). */
export async function handleAuditRepoHygiene(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  if (repos.length === 0) {
    return createGovFailure('Missing Required Flag', 'audit-repo-hygiene requires --repos <owner/repo,...>.', 400);
  }

  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? loaded.config.ticketSync.apiBaseUrl;
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appPrivateKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');
  const explicitToken = getOptionalFlag(event.flags, 'token');
  const getToken =
    !explicitToken && appId && appPrivateKey
      ? createGitHubAppTokenProvider({ appId, privateKeyPem: appPrivateKey, apiBaseUrl, timeoutMs: loaded.config.ticketSync.timeoutMs })
      : undefined;

  const token =
    explicitToken ??
    event.services.resolveEnv('GH_TOKEN') ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');

  const report = await event.services.auditRepoHygiene({ repos, apiBaseUrl, token, getToken });
  const format = getOptionalFlag(event.flags, 'format') ?? 'json';
  const rawText = format === 'markdown' ? formatRepoHygieneMarkdown(report) : undefined;

  if (!report.ok) {
    return createGovFailure('Repo Hygiene Drift', `Detected ${report.findingCount} repo hygiene finding(s).`, 422, report, rawText);
  }

  return createGovSuccess(`Repo hygiene verified across ${report.reposChecked} repo(s)`, report, 200, rawText);
}
