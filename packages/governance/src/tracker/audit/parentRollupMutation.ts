import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { syncIssueProjectV2Status } from '../board/deliveryProjectSync.ts';
import { DELIVERY_LABEL_SPECS, DELIVERY_STATES } from '../delivery/deliveryConstants.ts';
import { resolveCurrentDeliveryState } from '../delivery/deliveryFsm.ts';
import { HTTP_DEFAULTS, USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { DeliveryState } from '../types/delivery.ts';
import type { GitHubTokenProvider, SubIssueNode, TrackerFetchLike } from '../types/tracker.ts';
import { TRACKER_ISSUE_STATE } from './trackerIssueStateEnums.ts';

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

/** Renders the idempotent parent Epic rollup progress comment (`<!-- bos-parent-issue-sync -->`). */
export const renderParentRollupComment = (
  marker: string,
  subIssues: readonly SubIssueNode[],
  decision: ParentRollupDecision,
): string => {
  const header =
    decision.deliveryState === 'delivery:live-verified'
      ? `### ✅ All ${decision.completedCount}/${decision.totalCount} Sub-Issues Complete (${decision.boardColumn})`
      : `### 🔄 Sub-Issue Rollup Progress: **${decision.completedCount}/${decision.totalCount}** Complete · Status: **${decision.boardColumn}**`;

  const rows = subIssues.map((sub) => {
    const box = sub.state === TRACKER_ISSUE_STATE.CLOSED ? '[x]' : '[ ]';
    const badge = resolveCurrentDeliveryState(sub.labels ?? []);
    const suffix = badge ? ` (\`${badge}\`)` : '';
    return `- ${box} ${sub.ref.owner}/${sub.ref.repo}#${sub.ref.number} — ${sub.title}${suffix}`;
  });

  return [marker, header, '', ...rows].join('\n');
};

const ghReq = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<number> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': CONTENT_TYPE.JSON } : {}),
  };
  const res = await fetchImpl(url, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return res.status;
};

/** Syncs a GitHub parent Epic's mutually exclusive `delivery:*` label and linked Projects v2 Status columns. */
export const applyGitHubParentDeliveryMutation = async (
  parent: SubIssueNode,
  decision: ParentRollupDecision,
  auth: ParentRollupMutationAuth,
): Promise<{ readonly syncedProjects: number }> => {
  const fetchImpl: TrackerFetchLike = auth.fetchImpl ?? ((u, init) => fetch(u, init));
  const apiBase = (auth.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  const timeoutMs = auth.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;

  const repoSlug = `${parent.ref.owner}/${parent.ref.repo}`;
  const repoBase = `${apiBase}/repos/${repoSlug}`;
  const token = auth.getToken ? await auth.getToken(repoSlug) : auth.token;
  const currentLabels = parent.labels ?? [];

  if (decision.deliveryState) {
    const spec = DELIVERY_LABEL_SPECS[decision.deliveryState];
    await ghReq(fetchImpl, `${repoBase}/labels`, HTTP_METHOD.POST, token, timeoutMs, spec);
  }

  for (const stale of DELIVERY_STATES) {
    if (stale !== decision.deliveryState && currentLabels.includes(stale)) {
      await ghReq(fetchImpl, `${repoBase}/issues/${parent.ref.number}/labels/${encodeURIComponent(stale)}`, HTTP_METHOD.DELETE, token, timeoutMs);
    }
  }

  if (decision.deliveryState && !currentLabels.includes(decision.deliveryState)) {
    await ghReq(fetchImpl, `${repoBase}/issues/${parent.ref.number}/labels`, HTTP_METHOD.POST, token, timeoutMs, { labels: [decision.deliveryState] });
  }

  const fallbackToken = auth.fallbackToken ?? auth.token;
  const proj = await syncIssueProjectV2Status({
    owner: parent.ref.owner, repo: parent.ref.repo, issueNumber: parent.ref.number,
    ...(decision.deliveryState === undefined ? {} : { nextState: decision.deliveryState }),
    targetColumn: decision.boardColumn,
    ...(token === undefined ? {} : { token }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    ...(auth.extraProjectIds === undefined ? {} : { extraProjectIds: auth.extraProjectIds }),
    apiBaseUrl: apiBase,
    ...(auth.graphqlUrl === undefined ? {} : { graphqlUrl: auth.graphqlUrl }),
    timeoutMs,
    fetchImpl,
  });

  return { syncedProjects: proj.syncedProjects };
};
