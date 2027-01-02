import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { resolveCurrentDeliveryState } from '../delivery/deliveryFsm.ts';
import type { IssueRef, IssueTrackerAdapter, ParentSyncResult } from '../types/tracker.ts';
import { GITHUB_ISSUE_STATE, TRACKER_ISSUE_STATE } from './trackerIssueStateEnums.ts';
import {
  applyGitHubParentDeliveryMutation,
  computeParentDeliveryRollup,
  renderParentRollupComment,
  type ParentRollupMutationAuth,
} from './parentRollup.ts';

const formatRef = (ref: IssueRef): string => {
  return `${ref.owner}/${ref.repo}#${ref.number}`;
};

/** Evaluates a sub-issue's parent Epic, updates its progress comment, delivery label, open/closed state, and ProjectV2 board. */
export const syncParentIssue = async (
  adapter: IssueTrackerAdapter,
  target: IssueRef,
  policy: ResolvedGovernanceConfig['ticketSync'] = DEFAULT_TICKET_SYNC_POLICY,
  dryRun = false,
  mutationAuth?: ParentRollupMutationAuth,
): Promise<ParentSyncResult> => {
  const hierarchy = await adapter.getIssueHierarchy(target);
  if (!hierarchy.parent) {
    return {
      ok: true,
      hasParent: false,
      closedCount: 0,
      totalCount: 0,
      closedParent: false,
      updatedComment: false,
      summary: `${formatRef(target)} has no parent issue; nothing to sync.`,
    };
  }

  const { parent } = hierarchy;
  const subIssues = parent.subIssues;

  const decision = computeParentDeliveryRollup(
    subIssues.map((s) => {
      const deliveryState = resolveCurrentDeliveryState(s.labels ?? []);
      return { state: s.state, ...(deliveryState === undefined ? {} : { deliveryState }) };
    }),
  );

  const closedCount = decision.completedCount;
  const totalCount = decision.totalCount;

  const shouldClose = decision.issueState === GITHUB_ISSUE_STATE.CLOSED && policy.autoCloseParent && parent.state !== TRACKER_ISSUE_STATE.CLOSED;
  const shouldReopen = decision.issueState === GITHUB_ISSUE_STATE.OPEN && policy.autoCloseParent && parent.state === TRACKER_ISSUE_STATE.CLOSED;
  const parentRefLabel = formatRef(parent.ref);

  let updatedComment = false;
  if (policy.idempotentProgressComment && !dryRun) {
    const commentBody = renderParentRollupComment(policy.progressCommentMarker, subIssues, decision);
    await adapter.upsertMarkedComment(parent.ref, policy.progressCommentMarker, commentBody);
    updatedComment = true;
  }

  let closedParent = false;
  if (shouldClose && !dryRun) {
    await adapter.updateIssueState(parent.ref, GITHUB_ISSUE_STATE.CLOSED);
    closedParent = true;
  } else if (shouldReopen && !dryRun) {
    await adapter.updateIssueState(parent.ref, GITHUB_ISSUE_STATE.OPEN);
  }

  let syncedProjects: number | undefined;
  if (mutationAuth && !dryRun) {
    const res = await applyGitHubParentDeliveryMutation(parent, decision, mutationAuth);
    syncedProjects = res.syncedProjects;
  }

  const summary = closedParent
    ? `Closed parent ${parentRefLabel} (${closedCount}/${totalCount} sub-issues complete -> ${decision.boardColumn}).`
    : `Synced parent ${parentRefLabel} (${closedCount}/${totalCount} sub-issues complete -> ${decision.boardColumn}${dryRun ? ', dry-run' : ''}).`;

  return {
    ok: true,
    hasParent: true,
    parentRef: parentRefLabel,
    closedCount,
    totalCount,
    closedParent,
    updatedComment,
    ...(decision.deliveryState === undefined ? {} : { parentDeliveryState: decision.deliveryState }),
    boardColumn: decision.boardColumn,
    ...(syncedProjects !== undefined ? { syncedProjects } : {}),
    summary,
  };
};
