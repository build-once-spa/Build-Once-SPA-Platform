import { GITHUB_ISSUE_STATE } from '../audit/trackerIssueStateEnums.ts';
import type { ApplyDeliveryTransitionReport } from '../types/delivery.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import type { GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';
import type { DeliveryMode } from '../types/verification.ts';
import {
  resolveClosingPullRequestsForIssue,
  type ClosingPullRequestRef,
  type ResolveClosingPullRequestsOptions,
  type ResolveClosingPullRequestsResult,
} from './closedIssueQuery.ts';
import { applyDeliveryTransitionToGithub } from './deliveryGithub.ts';

export { resolveClosingPullRequestsForIssue };
export type { ClosingPullRequestRef, ResolveClosingPullRequestsOptions, ResolveClosingPullRequestsResult };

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
  readonly deliveryMode?: DeliveryMode;
  readonly autoVerifyOnMerge?: boolean;
}

/** Outcome of the `issues: closed` delivery-FSM trigger. */
export interface ApplyClosedIssueDeliveryResult {
  readonly ok: true;
  readonly skipped?: 'issue-not-closed' | 'closed-as-not-planned' | 'no-active-delivery-label' | 'no-merged-closing-pr';
  readonly closingPullRequest?: ClosingPullRequestRef;
  readonly report?: ApplyDeliveryTransitionReport;
}

/**
 * Handles an `issues: closed` event: when the issue carries an active delivery label and was closed by a
 * merged pull request (in any repository), applies the normal `pr-merged` FSM transition using that PR's metadata.
 * Guardrails: no auto-advance when closed as not planned, unmerged, or without a merged closing-PR reference.
 */
export const applyClosedIssueDeliveryTransition = async (
  options: ApplyClosedIssueDeliveryOptions,
): Promise<ApplyClosedIssueDeliveryResult> => {
  const resolved = await resolveClosingPullRequestsForIssue({
    owner: options.owner,
    repo: options.repo,
    issueNumber: options.issueNumber,
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ...(options.apiBaseUrl === undefined ? {} : { apiBaseUrl: options.apiBaseUrl }),
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
  });

  if (resolved.state !== GITHUB_ISSUE_STATE.CLOSED) return { ok: true, skipped: 'issue-not-closed' };
  if (resolved.stateReason?.toUpperCase() === 'NOT_PLANNED') return { ok: true, skipped: 'closed-as-not-planned' };

  const activeLabels = new Set([
    'delivery:in-progress',
    'delivery:pr-checks-running',
    'delivery:ready-for-review',
    'delivery:merged-pending-prod',
  ]);
  if (!resolved.labels.some((label) => activeLabels.has(label))) return { ok: true, skipped: 'no-active-delivery-label' };

  const closingPullRequest = resolved.mergedPullRequests[0];
  if (!closingPullRequest) return { ok: true, skipped: 'no-merged-closing-pr' };

  // Reuse the normal pr-merged path with the closing PR's metadata (cross-repo aware).
  const report = await applyDeliveryTransitionToGithub({
    owner: options.owner,
    repo: options.repo,
    event: 'pr-merged',
    issues: [options.issueNumber],
    ...(closingPullRequest.mergeCommitSha === undefined ? {} : { commitSha: closingPullRequest.mergeCommitSha }),
    runUrl: options.runUrl ?? closingPullRequest.url,
    ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
    ...(options.syncProjects === undefined ? {} : { syncProjects: options.syncProjects }),
    ...(options.cascadeParentRollup === undefined ? {} : { cascadeParentRollup: options.cascadeParentRollup }),
    ...(options.token === undefined ? {} : { token: options.token }),
    ...(options.fallbackToken === undefined ? {} : { fallbackToken: options.fallbackToken }),
    ...(options.getToken === undefined ? {} : { getToken: options.getToken }),
    ...(options.apiBaseUrl === undefined ? {} : { apiBaseUrl: options.apiBaseUrl }),
    ...(options.graphqlUrl === undefined ? {} : { graphqlUrl: options.graphqlUrl }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
    ...(options.boardPolicy === undefined ? {} : { boardPolicy: options.boardPolicy }),
    ...(options.extraProjectIds === undefined ? {} : { extraProjectIds: options.extraProjectIds }),
    ...(options.ledgerCommentMarker === undefined ? {} : { ledgerCommentMarker: options.ledgerCommentMarker }),
    ...(options.deliveryMode === undefined ? {} : { deliveryMode: options.deliveryMode }),
    ...(options.autoVerifyOnMerge === undefined ? {} : { autoVerifyOnMerge: options.autoVerifyOnMerge }),
  });

  return { ok: true, closingPullRequest, report };
};
