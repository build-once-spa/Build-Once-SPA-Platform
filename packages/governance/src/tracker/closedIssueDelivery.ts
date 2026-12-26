import type { ResolvedBoardSyncPolicy } from './boardSyncPolicy.ts';
import { applyDeliveryTransitionToGithub } from './deliveryGithub.ts';
import type { ApplyDeliveryTransitionReport } from './deliveryTypes.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { TrackerFetchLike } from './types.ts';

/** Inputs for resolving closing merged PR references for one GitHub issue across repositories. */
export interface ResolveClosingPullRequestsOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Minimal metadata for one merged pull request that closed an issue. */
export interface ClosingPullRequestRef {
  readonly owner: string;
  readonly repo: string;
  readonly number: number;
  readonly url: string;
  readonly mergeCommitSha?: string;
  readonly title?: string;
}

/** Resolution result returned by `resolveClosingPullRequestsForIssue`. */
export interface ResolveClosingPullRequestsResult {
  readonly state: 'open' | 'closed';
  readonly stateReason?: string;
  readonly labels: readonly string[];
  readonly mergedPullRequests: readonly ClosingPullRequestRef[];
}

/** Options for advancing a closed issue through the delivery FSM using its closing merged PR metadata. */
export interface ApplyClosedIssueDeliveryOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly runUrl?: string;
  readonly dryRun?: boolean;
  readonly syncProjects?: boolean;
  readonly cascadeParentRollup?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly boardPolicy?: ResolvedBoardSyncPolicy;
  readonly extraProjectIds?: readonly string[];
  readonly ledgerCommentMarker?: string;
}

/** Outcome of the `issues: closed` delivery-FSM trigger. */
export interface ApplyClosedIssueDeliveryResult {
  readonly ok: true;
  readonly skipped?: 'issue-not-closed' | 'closed-as-not-planned' | 'no-active-delivery-label' | 'no-merged-closing-pr';
  readonly closingPullRequest?: ClosingPullRequestRef;
  readonly report?: ApplyDeliveryTransitionReport;
}

const CLOSED_ISSUE_QUERY =
  'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){state stateReason labels(first:30){nodes{name}} closedByPullRequestsReferences(first:10){nodes{number url merged mergeCommit{oid} title repository{nameWithOwner}}}}}}}';

interface ClosedIssuePayload {
  readonly data?: {
    readonly repository?: {
      readonly issue?: {
        readonly state?: string;
        readonly stateReason?: string | null;
        readonly labels?: { readonly nodes?: ReadonlyArray<{ readonly name?: string } | null> } | null;
        readonly closedByPullRequestsReferences?: {
          readonly nodes?: ReadonlyArray<{
            readonly number?: number;
            readonly url?: string;
            readonly merged?: boolean;
            readonly mergeCommit?: { readonly oid?: string } | null;
            readonly title?: string;
            readonly repository?: { readonly nameWithOwner?: string } | null;
          } | null> | null;
        } | null;
      } | null;
    } | null;
  };
  readonly errors?: ReadonlyArray<{ readonly message?: string }>;
}

function resolveGraphqlUrl(options: { readonly graphqlUrl?: string; readonly apiBaseUrl?: string }): string {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
}

async function resolveToken(options: ResolveClosingPullRequestsOptions): Promise<string | undefined> {
  if (options.token) return options.token;
  if (options.fallbackToken) return options.fallbackToken;
  if (!options.getToken) return undefined;
  try {
    return await options.getToken(options.owner);
  } catch (err) {
    void err;
    return undefined;
  }
}

/** Resolves `closedByPullRequestsReferences` for one issue, returning only merged closing PRs. */
export async function resolveClosingPullRequestsForIssue(
  options: ResolveClosingPullRequestsOptions,
): Promise<ResolveClosingPullRequestsResult> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const token = await resolveToken(options);
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'build-once-spa-governance',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetchImpl(resolveGraphqlUrl(options), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: CLOSED_ISSUE_QUERY,
      variables: { owner: options.owner, repo: options.repo, number: options.issueNumber },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const payload = text ? (JSON.parse(text) as ClosedIssuePayload) : ({} as ClosedIssuePayload);

  if (res.status >= 400 || (payload.errors?.length ?? 0) > 0) {
    const detail = payload.errors?.map((error) => error.message ?? 'unknown').join('; ') ?? `HTTP ${res.status}`;
    throw new Error(`Failed to resolve closing pull requests for ${options.owner}/${options.repo}#${options.issueNumber}: ${detail}`);
  }

  const issue = payload.data?.repository?.issue;
  if (!issue) {
    throw new Error(`Issue ${options.owner}/${options.repo}#${options.issueNumber} not found for closing-PR resolution.`);
  }

  const mergedPullRequests: ClosingPullRequestRef[] = [];
  const seen = new Set<string>();

  for (const node of issue.closedByPullRequestsReferences?.nodes ?? []) {
    if (!node?.merged || !node.url || typeof node.number !== 'number' || !node.repository?.nameWithOwner) continue;
    if (seen.has(node.url)) continue;

    seen.add(node.url);
    const [owner = '', repo = ''] = node.repository.nameWithOwner.split('/');
    mergedPullRequests.push({
      owner,
      repo,
      number: node.number,
      url: node.url,
      ...(node.mergeCommit?.oid ? { mergeCommitSha: node.mergeCommit.oid } : {}),
      ...(node.title ? { title: node.title } : {}),
    });
  }

  return {
    state: issue.state?.toUpperCase() === 'CLOSED' ? 'closed' : 'open',
    ...(issue.stateReason ? { stateReason: issue.stateReason } : {}),
    labels: (issue.labels?.nodes ?? []).map((label) => label?.name ?? '').filter(Boolean),
    mergedPullRequests,
  };
}

/**
 * Handles an `issues: closed` event: when the issue carries an active delivery label and was closed by a
 * merged pull request (in any repository), applies the normal `pr-merged` FSM transition using that PR's metadata.
 * Guardrails: no auto-advance when closed as not planned, unmerged, or without a merged closing-PR reference.
 */
export async function applyClosedIssueDeliveryTransition(
  options: ApplyClosedIssueDeliveryOptions,
): Promise<ApplyClosedIssueDeliveryResult> {
  const resolved = await resolveClosingPullRequestsForIssue({
    owner: options.owner,
    repo: options.repo,
    issueNumber: options.issueNumber,
    token: options.token,
    fallbackToken: options.fallbackToken,
    getToken: options.getToken,
    apiBaseUrl: options.apiBaseUrl,
    graphqlUrl: options.graphqlUrl,
    timeoutMs: options.timeoutMs,
    fetchImpl: options.fetchImpl,
  });

  if (resolved.state !== 'closed') return { ok: true, skipped: 'issue-not-closed' };
  if (resolved.stateReason?.toUpperCase() === 'NOT_PLANNED') return { ok: true, skipped: 'closed-as-not-planned' };

  const activeLabels = new Set(['delivery:in-progress', 'delivery:merged-pending-prod']);
  if (!resolved.labels.some((label) => activeLabels.has(label))) return { ok: true, skipped: 'no-active-delivery-label' };

  const closingPullRequest = resolved.mergedPullRequests[0];
  if (!closingPullRequest) return { ok: true, skipped: 'no-merged-closing-pr' };

  // Reuse the normal pr-merged path with the closing PR's metadata (cross-repo aware).
  const report = await applyDeliveryTransitionToGithub({
    owner: options.owner,
    repo: options.repo,
    event: 'pr-merged',
    issues: [options.issueNumber],
    commitSha: closingPullRequest.mergeCommitSha,
    runUrl: options.runUrl ?? closingPullRequest.url,
    dryRun: options.dryRun,
    syncProjects: options.syncProjects,
    cascadeParentRollup: options.cascadeParentRollup,
    token: options.token,
    fallbackToken: options.fallbackToken,
    getToken: options.getToken,
    apiBaseUrl: options.apiBaseUrl,
    graphqlUrl: options.graphqlUrl,
    timeoutMs: options.timeoutMs,
    fetchImpl: options.fetchImpl,
    boardPolicy: options.boardPolicy,
    extraProjectIds: options.extraProjectIds,
    ledgerCommentMarker: options.ledgerCommentMarker,
  });

  return { ok: true, closingPullRequest, report };
}
