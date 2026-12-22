import { resolveCurrentDeliveryState } from './deliveryFsm.ts';
import { DELIVERY_STATE_TO_PROJECT_STATUS, syncIssueProjectV2Status } from './deliveryProjectSync.ts';
import { DELIVERY_LABEL_SPECS, DELIVERY_STATES } from './deliveryTypes.ts';
import type { DeliveryEvent, DeliveryState } from './deliveryTypes.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { SubIssueNode, TrackerFetchLike } from './types.ts';

/** Normalized child state input evaluated by `computeParentDeliveryRollup`. */
export interface ChildDeliverySummary {
  readonly state: 'OPEN' | 'CLOSED';
  readonly deliveryState?: DeliveryState;
}

/** Deterministic parent Epic rollup state computed from its children. */
export interface ParentRollupDecision {
  readonly deliveryState: DeliveryState | undefined;
  readonly boardColumn: string;
  readonly issueState: 'open' | 'closed';
  readonly completedCount: number;
  readonly activeCount: number;
  readonly totalCount: number;
}

/** Optional GitHub authentication and transport settings for mutating parent labels and ProjectV2 boards. */
export interface ParentRollupMutationAuth {
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly extraProjectIds?: readonly string[];
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Computes the deterministic aggregate parent Epic state from its child work items. */
export function computeParentDeliveryRollup(
  children: readonly ChildDeliverySummary[],
): ParentRollupDecision {
  const totalCount = children.length;
  const completedCount = children.filter(
    (c) => c.state === 'CLOSED' || c.deliveryState === 'delivery:live-verified',
  ).length;
  const activeCount = children.filter((c) => c.state === 'CLOSED' || c.deliveryState !== undefined).length;

  if (totalCount === 0) {
    return { deliveryState: undefined, boardColumn: 'Backlog', issueState: 'open', completedCount: 0, activeCount: 0, totalCount: 0 };
  }

  if (children.some((c) => c.deliveryState === 'delivery:verification-failed')) {
    return { deliveryState: 'delivery:verification-failed', boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:verification-failed'], issueState: 'open', completedCount, activeCount, totalCount };
  }

  if (children.some((c) => c.deliveryState === 'delivery:remediating')) {
    return { deliveryState: 'delivery:remediating', boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:remediating'], issueState: 'open', completedCount, activeCount, totalCount };
  }

  const hasPendingProd = children.some((c) => c.deliveryState === 'delivery:merged-pending-prod');
  if (completedCount === totalCount && !hasPendingProd) {
    return { deliveryState: 'delivery:live-verified', boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:live-verified'], issueState: 'closed', completedCount, activeCount, totalCount };
  }

  const allMergedOrComplete = children.every(
    (c) => c.state === 'CLOSED' || c.deliveryState === 'delivery:live-verified' || c.deliveryState === 'delivery:merged-pending-prod',
  );
  if (allMergedOrComplete && hasPendingProd) {
    return { deliveryState: 'delivery:merged-pending-prod', boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:merged-pending-prod'], issueState: 'open', completedCount, activeCount, totalCount };
  }

  if (activeCount > 0) {
    return { deliveryState: 'delivery:in-progress', boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:in-progress'], issueState: 'open', completedCount, activeCount, totalCount };
  }

  return { deliveryState: undefined, boardColumn: 'Backlog', issueState: 'open', completedCount, activeCount, totalCount };
}

/** Maps a rolled-up `DeliveryState` to the canonical `DeliveryEvent` for provider-agnostic adapters. */
export function rollupDeliveryStateToEvent(state: DeliveryState): DeliveryEvent {
  if (state === 'delivery:live-verified') return 'live-verified';
  if (state === 'delivery:merged-pending-prod') return 'pr-merged';
  if (state === 'delivery:verification-failed') return 'verification-failed';
  if (state === 'delivery:remediating') return 'fix-pr-opened';
  return 'pr-opened';
}

/** Renders the idempotent parent Epic rollup progress comment (`<!-- bos-parent-issue-sync -->`). */
export function renderParentRollupComment(
  marker: string,
  subIssues: readonly SubIssueNode[],
  decision: ParentRollupDecision,
): string {
  const header =
    decision.deliveryState === 'delivery:live-verified'
      ? `### ✅ All ${decision.completedCount}/${decision.totalCount} Sub-Issues Complete (${decision.boardColumn})`
      : `### 🔄 Sub-Issue Rollup Progress: **${decision.completedCount}/${decision.totalCount}** Complete · Status: **${decision.boardColumn}**`;

  const rows = subIssues.map((sub) => {
    const box = sub.state === 'CLOSED' ? '[x]' : '[ ]';
    const badge = resolveCurrentDeliveryState(sub.labels ?? []);
    const suffix = badge ? ` (\`${badge}\`)` : '';
    return `- ${box} ${sub.ref.owner}/${sub.ref.repo}#${sub.ref.number} — ${sub.title}${suffix}`;
  });

  return [marker, header, '', ...rows].join('\n');
}

async function ghReq(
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

/** Syncs a GitHub parent Epic's mutually exclusive `delivery:*` label and linked Projects v2 Status columns. */
export async function applyGitHubParentDeliveryMutation(
  parent: SubIssueNode,
  decision: ParentRollupDecision,
  auth: ParentRollupMutationAuth,
): Promise<{ readonly syncedProjects: number }> {
  const fetchImpl = auth.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const apiBase = (auth.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const timeoutMs = auth.timeoutMs ?? 10_000;

  const repoSlug = `${parent.ref.owner}/${parent.ref.repo}`;
  const repoBase = `${apiBase}/repos/${repoSlug}`;
  const token = auth.getToken ? await auth.getToken(repoSlug) : auth.token;
  const currentLabels = parent.labels ?? [];

  if (decision.deliveryState) {
    const spec = DELIVERY_LABEL_SPECS[decision.deliveryState];
    await ghReq(fetchImpl, `${repoBase}/labels`, 'POST', token, timeoutMs, spec);
  }

  for (const stale of DELIVERY_STATES) {
    if (stale !== decision.deliveryState && currentLabels.includes(stale)) {
      await ghReq(fetchImpl, `${repoBase}/issues/${parent.ref.number}/labels/${encodeURIComponent(stale)}`, 'DELETE', token, timeoutMs);
    }
  }

  if (decision.deliveryState && !currentLabels.includes(decision.deliveryState)) {
    await ghReq(fetchImpl, `${repoBase}/issues/${parent.ref.number}/labels`, 'POST', token, timeoutMs, { labels: [decision.deliveryState] });
  }

  const proj = await syncIssueProjectV2Status({
    owner: parent.ref.owner, repo: parent.ref.repo, issueNumber: parent.ref.number,
    nextState: decision.deliveryState, targetColumn: decision.boardColumn,
    token, fallbackToken: auth.fallbackToken ?? auth.token, extraProjectIds: auth.extraProjectIds,
    apiBaseUrl: apiBase, graphqlUrl: auth.graphqlUrl, timeoutMs, fetchImpl,
  });

  return { syncedProjects: proj.syncedProjects };
}
