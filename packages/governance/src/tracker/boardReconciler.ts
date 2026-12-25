import { DELIVERY_LABEL_SPECS } from './deliveryTypes.ts';
import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { planDeliveryParity, resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import type { ResolvedBoardSyncPolicy } from './boardSyncPolicy.ts';
import { resolveProjectBoardTokens } from './deliveryParity.ts';
import { syncIssueProjectV2Status } from './deliveryProjectSync.ts';
import { createGitHubTrackerAdapter } from './githubAdapter.ts';
import type { ParentRollupMutationAuth } from './parentRollup.ts';
import { syncParentIssue } from './syncParentIssue.ts';
import type { ParentSyncResult, TrackerFetchLike } from './types.ts';

/** Options accepted by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsOptions extends ParentRollupMutationAuth {
  readonly repos: readonly string[];
  readonly reconcileBoards?: boolean;
  readonly boardPolicy?: ResolvedBoardSyncPolicy;
  readonly dryRun?: boolean;
  readonly policy?: ResolvedGovernanceConfig['ticketSync'];
}

/** Structured summary returned by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsReport {
  readonly ok: boolean;
  readonly reposScanned: readonly string[];
  readonly epicsSynced: readonly ParentSyncResult[];
  readonly leafItemsReconciled: number;
  readonly driftItems: number;
  readonly labelsAdded: number;
  readonly issuesClosed: number;
  readonly issuesReopened: number;
  readonly boardItemsUpdated: number;
  readonly dryRun: boolean;
}

interface RawRepoIssue {
  readonly number: number;
  readonly state: string;
  readonly pull_request?: unknown;
  readonly labels?: ReadonlyArray<{ readonly name?: string }>;
  readonly sub_issues_summary?: { readonly total?: number };
}

async function listAllRepoIssues(
  fetchImpl: TrackerFetchLike,
  apiBase: string,
  owner: string,
  repo: string,
  token: string | undefined,
  timeoutMs: number,
): Promise<readonly RawRepoIssue[]> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const issues: RawRepoIssue[] = [];

  for (let page = 1; page <= 5; page += 1) {
    const url = `${apiBase}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=all&per_page=100&page=${page}`;
    const res = await fetchImpl(url, { method: 'GET', headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`Failed to list issues for ${owner}/${repo} (HTTP ${res.status}).`);

    const batch = (JSON.parse(await res.text()) as readonly RawRepoIssue[]).filter((i) => !i.pull_request);
    issues.push(...batch);
    if (batch.length < 100) break;
  }

  return issues;
}

async function restCall(
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<number> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };
  const res = await fetchImpl(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs) });
  return res.status;
}

/** Reconciles all parent Epics and leaf ticket labels/states/ProjectV2 columns across `repos`. */
export async function reconcileRepositoryTicketsAndBoards(
  options: ReconcileBoardsOptions,
): Promise<ReconcileBoardsReport> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const apiBase = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const policy = options.policy ?? DEFAULT_TICKET_SYNC_POLICY;
  const boardPolicy = options.boardPolicy ?? resolveBoardSyncPolicy(options.policy?.projectBoard);
  const dryRun = Boolean(options.dryRun);

  const projectTokens = await resolveProjectBoardTokens({
    token: options.token, fallbackToken: options.fallbackToken, getToken: options.getToken,
    ownerLogins: boardPolicy.ownerLogins,
  });
  const adapter = createGitHubTrackerAdapter({
    token: options.token, getToken: options.getToken, apiBaseUrl: apiBase,
    graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl,
  });
  const auth: ParentRollupMutationAuth = {
    token: options.token, fallbackToken: options.fallbackToken, getToken: options.getToken,
    apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl,
  };

  const reposScanned: string[] = [];
  const epicsSynced: ParentSyncResult[] = [];
  let leafItemsReconciled = 0;
  let driftItems = 0;

  let labelsAdded = 0;
  let issuesClosed = 0;
  let issuesReopened = 0;
  let boardItemsUpdated = 0;

  for (const slug of options.repos) {
    const [owner, repo] = slug.trim().split('/');
    if (!owner || !repo) continue;
    reposScanned.push(`${owner}/${repo}`);

    const repoToken = options.getToken ? await options.getToken(`${owner}/${repo}`) : options.token ?? options.fallbackToken;
    const issues = await listAllRepoIssues(fetchImpl, apiBase, owner, repo, repoToken, timeoutMs);
    const repoBase = `${apiBase}/repos/${owner}/${repo}`;

    for (const issue of issues) {
      const subTotal = issue.sub_issues_summary?.total ?? 0;
      if (subTotal > 0) {
        const res = await syncParentIssue(adapter, { owner, repo, number: issue.number }, policy, dryRun, auth);
        if (res.hasParent) epicsSynced.push(res);
        continue;
      }

      if (!options.reconcileBoards) continue;
      leafItemsReconciled += 1;
      const labelNames = (issue.labels ?? []).map((l) => l.name ?? '').filter(Boolean);
      const plan = planDeliveryParity({ state: issue.state, labels: labelNames }, boardPolicy);
      if (plan.ambiguous) {
        driftItems += 1;
        continue;
      }

      if (plan.labelToAdd && !labelNames.includes(plan.labelToAdd)) {
        driftItems += 1;
        if (!dryRun) {
          const ensured = await restCall(fetchImpl, `${repoBase}/labels`, 'POST', repoToken, timeoutMs, DELIVERY_LABEL_SPECS[plan.labelToAdd]);
          const added = ensured === 201 || ensured === 422
            ? await restCall(fetchImpl, `${repoBase}/issues/${issue.number}/labels`, 'POST', repoToken, timeoutMs, { labels: [plan.labelToAdd] })
            : ensured;
          if (added >= 200 && added < 300) labelsAdded += 1;
        }
      }

      if (plan.issueStateDrift && boardPolicy.enforceIssueState) {
        driftItems += 1;
        if (!dryRun) {
          const status = await restCall(fetchImpl, `${repoBase}/issues/${issue.number}`, 'PATCH', repoToken, timeoutMs, { state: plan.targetIssueState });
          if (status >= 200 && status < 300) {
            if (plan.targetIssueState === 'closed') issuesClosed += 1;
            else issuesReopened += 1;
          }
        }
      }

      const proj = await syncIssueProjectV2Status({
        owner, repo, issueNumber: issue.number, nextState: plan.canonicalState,
        targetColumn: plan.targetColumn ?? boardPolicy.backlogStatus, token: repoToken,
        fallbackToken: options.fallbackToken, tokenCandidates: projectTokens, dryRun,
        apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl,
      });
      boardItemsUpdated += proj.updatedProjects;
      driftItems += proj.updatedProjects;
    }
  }

  return {
    ok: true, reposScanned, epicsSynced, leafItemsReconciled, driftItems, labelsAdded,
    issuesClosed, issuesReopened, boardItemsUpdated, dryRun,
  };
}
