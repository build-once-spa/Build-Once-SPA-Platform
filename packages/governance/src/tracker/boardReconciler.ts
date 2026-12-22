import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { resolveCurrentDeliveryState } from './deliveryFsm.ts';
import { DELIVERY_STATE_TO_PROJECT_STATUS, syncIssueProjectV2Status } from './deliveryProjectSync.ts';
import { createGitHubTrackerAdapter } from './githubAdapter.ts';
import type { ParentRollupMutationAuth } from './parentRollup.ts';
import { syncParentIssue } from './syncParentIssue.ts';
import type { ParentSyncResult, TrackerFetchLike } from './types.ts';

/** Options accepted by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsOptions extends ParentRollupMutationAuth {
  readonly repos: readonly string[];
  readonly reconcileBoards?: boolean;
  readonly dryRun?: boolean;
  readonly policy?: ResolvedGovernanceConfig['ticketSync'];
}

/** Structured summary returned by `reconcileRepositoryTicketsAndBoards`. */
export interface ReconcileBoardsReport {
  readonly ok: boolean;
  readonly reposScanned: readonly string[];
  readonly epicsSynced: readonly ParentSyncResult[];
  readonly leafItemsReconciled: number;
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

/** Reconciles all parent Epics (and optionally all leaf ticket ProjectV2 columns) across `repos`. */
export async function reconcileRepositoryTicketsAndBoards(
  options: ReconcileBoardsOptions,
): Promise<ReconcileBoardsReport> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const apiBase = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;
  const policy = options.policy ?? DEFAULT_TICKET_SYNC_POLICY;
  const dryRun = Boolean(options.dryRun);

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

  for (const slug of options.repos) {
    const [owner, repo] = slug.trim().split('/');
    if (!owner || !repo) continue;
    reposScanned.push(`${owner}/${repo}`);

    const repoToken = options.getToken ? await options.getToken(`${owner}/${repo}`) : options.token;
    const issues = await listAllRepoIssues(fetchImpl, apiBase, owner, repo, repoToken, timeoutMs);

    for (const issue of issues) {
      const subTotal = issue.sub_issues_summary?.total ?? 0;
      if (subTotal > 0) {
        const res = await syncParentIssue(adapter, { owner, repo, number: issue.number }, policy, dryRun, auth);
        if (res.hasParent) epicsSynced.push(res);
        continue;
      }

      if (!options.reconcileBoards) continue;

      const labelNames = (issue.labels ?? []).map((l) => l.name ?? '').filter(Boolean);
      const deliveryState = resolveCurrentDeliveryState(labelNames);
      const targetColumn = deliveryState
        ? DELIVERY_STATE_TO_PROJECT_STATUS[deliveryState]
        : issue.state.toUpperCase() === 'CLOSED'
          ? 'Live Verified'
          : 'Backlog';

      if (!dryRun) {
        const proj = await syncIssueProjectV2Status({
          owner, repo, issueNumber: issue.number, nextState: deliveryState, targetColumn,
          token: repoToken, fallbackToken: options.fallbackToken ?? options.token,
          apiBaseUrl: apiBase, graphqlUrl: options.graphqlUrl, timeoutMs, fetchImpl,
        });
        if (proj.syncedProjects > 0) leafItemsReconciled += 1;
      } else {
        leafItemsReconciled += 1;
      }
    }
  }

  return { ok: true, reposScanned, epicsSynced, leafItemsReconciled, dryRun };
}
