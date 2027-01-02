import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { computeParentDeliveryRollup, rollupDeliveryStateToEvent } from '../audit/parentRollup.ts';
import { GITHUB_ISSUE_STATE } from '../audit/trackerIssueStateEnums.ts';
import type { DeliveryEvent } from '../types/delivery.ts';
import type {
  TaskTrackerAdapter,
  WorkItemDeliveryBatchReport,
  WorkItemNode,
  WorkItemRef,
  WorkItemTransitionContext,
  WorkItemTransitionResult,
} from '../types/taskTracker.ts';
import type { ParentSyncResult } from '../types/tracker.ts';
import { extractDeliveryWorkItemRefs, formatWorkItemRef, parseWorkItemRef } from './workItemRefParser.ts';

export { extractDeliveryWorkItemRefs, formatWorkItemRef, parseWorkItemRef };

/** Applies a Delivery FSM transition across work items and syncs boards when capability-enabled. */
export const applyWorkItemDeliveryTransitions = async (
  adapter: TaskTrackerAdapter,
  refs: readonly WorkItemRef[],
  event: DeliveryEvent,
  context: WorkItemTransitionContext = {},
): Promise<WorkItemDeliveryBatchReport> => {
  const dryRun = Boolean(context.dryRun);
  const results: WorkItemTransitionResult[] = [];

  for (const ref of refs) {
    const res = await adapter.transitionDeliveryState(ref, event, context);
    let syncedBoards = res.syncedBoards;

    if (!dryRun && context.syncBoards !== false && adapter.capabilities.boardSync) {
      syncedBoards = await adapter.syncBoardFields(ref, res.plan.nextState);
    }

    results.push({ ...res, syncedBoards });
  }

  return {
    ok: true,
    provider: adapter.provider,
    event,
    dryRun,
    results,
  };
};

const renderWorkItemRollup = (marker: string, children: readonly WorkItemNode[], allClosed: boolean): string => {
  const closedCount = children.filter((c) => c.state === 'CLOSED').length;
  const header = allClosed
    ? `### ✅ All ${closedCount}/${children.length} Sub-Items Complete`
    : `### 🔄 Sub-Item Rollup Progress: **${closedCount}/${children.length}** Complete`;
  const rows = children.map((c) => `- ${c.state === 'CLOSED' ? '[x]' : '[ ]'} ${formatWorkItemRef(c.ref)} — ${c.title}`);

  return [marker, header, '', ...rows].join('\n');
};

/** Provider-agnostic parent Epic rollup using the 5-op `TaskTrackerAdapter` contract. */
export const syncParentWorkItem = async (
  adapter: TaskTrackerAdapter,
  target: WorkItemRef,
  policy: ResolvedGovernanceConfig['ticketSync'] = DEFAULT_TICKET_SYNC_POLICY,
  dryRun = false,
): Promise<ParentSyncResult> => {
  const hierarchy = await adapter.getWorkItemHierarchy(target);
  if (!hierarchy.parent) {
    return {
      ok: true,
      hasParent: false,
      closedCount: 0,
      totalCount: 0,
      closedParent: false,
      updatedComment: false,
      summary: `${formatWorkItemRef(target)} has no parent work item; nothing to sync.`,
    };
  }

  const { parent } = hierarchy;
  const decision = computeParentDeliveryRollup(
    parent.children.map((c) => ({
      state: c.state,
      ...(c.deliveryState === undefined ? {} : { deliveryState: c.deliveryState }),
    })),
  );
  const closedCount = decision.completedCount;
  const totalCount = decision.totalCount;
  const allClosed = decision.issueState === GITHUB_ISSUE_STATE.CLOSED;
  const parentRefLabel = formatWorkItemRef(parent.ref);

  let updatedComment = false;
  if (policy.idempotentProgressComment && adapter.capabilities.idempotentComments && !dryRun) {
    const body = renderWorkItemRollup(policy.progressCommentMarker, parent.children, allClosed);
    await adapter.upsertIdempotentComment(parent.ref, policy.progressCommentMarker, body);
    updatedComment = true;
  }

  let closedParent = false;
  let syncedProjects: number | undefined;
  if (!dryRun && decision.deliveryState) {
    const shouldTransition =
      (decision.issueState === GITHUB_ISSUE_STATE.CLOSED && policy.autoCloseParent && parent.state !== 'CLOSED') ||
      parent.deliveryState !== decision.deliveryState;
    if (shouldTransition) {
      const event = rollupDeliveryStateToEvent(decision.deliveryState);
      await adapter.transitionDeliveryState(parent.ref, event, { commitSha: 'sub-items-rollup' });
      if (decision.issueState === GITHUB_ISSUE_STATE.CLOSED) closedParent = true;
    }
    if (adapter.capabilities.boardSync) {
      syncedProjects = await adapter.syncBoardFields(parent.ref, decision.deliveryState);
    }
  }

  const summary = closedParent
    ? `Closed parent ${parentRefLabel} (${closedCount}/${totalCount} sub-items complete -> ${decision.boardColumn}).`
    : `Synced parent ${parentRefLabel} (${closedCount}/${totalCount} sub-items complete -> ${decision.boardColumn}${dryRun ? ', dry-run' : ''}).`;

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
