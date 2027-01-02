import { DELIVERY_STATE_TO_PROJECT_STATUS } from '../board/deliveryProjectSync.ts';
import type { DeliveryEvent, DeliveryState } from '../types/delivery.ts';
import { GITHUB_ISSUE_STATE, TRACKER_ISSUE_STATE, type TrackerIssueState } from './trackerIssueStateEnums.ts';
import {
  applyGitHubParentDeliveryMutation,
  renderParentRollupComment,
  type ParentRollupDecision,
  type ParentRollupMutationAuth,
} from './parentRollupMutation.ts';

export { applyGitHubParentDeliveryMutation, renderParentRollupComment };
export type { ParentRollupDecision, ParentRollupMutationAuth };

/** Normalized child state input evaluated by `computeParentDeliveryRollup`. */
export interface ChildDeliverySummary {
  readonly state: TrackerIssueState;
  readonly deliveryState?: DeliveryState;
}

/** Computes the deterministic aggregate parent Epic state from its child work items. */
export const computeParentDeliveryRollup = (
  children: readonly ChildDeliverySummary[],
): ParentRollupDecision => {
  const totalCount = children.length;
  const completedCount = children.filter(
    (c) => c.state === TRACKER_ISSUE_STATE.CLOSED || c.deliveryState === 'delivery:live-verified',
  ).length;
  const activeCount = children.filter((c) => c.state === TRACKER_ISSUE_STATE.CLOSED || c.deliveryState !== undefined).length;

  if (totalCount === 0) {
    return {
      deliveryState: undefined,
      boardColumn: 'Backlog',
      issueState: GITHUB_ISSUE_STATE.OPEN,
      completedCount: 0,
      activeCount: 0,
      totalCount: 0,
    };
  }

  if (children.some((c) => c.deliveryState === 'delivery:verification-failed')) {
    return {
      deliveryState: 'delivery:verification-failed',
      boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:verification-failed'],
      issueState: GITHUB_ISSUE_STATE.OPEN,
      completedCount,
      activeCount,
      totalCount,
    };
  }

  if (children.some((c) => c.deliveryState === 'delivery:remediating')) {
    return {
      deliveryState: 'delivery:remediating',
      boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:remediating'],
      issueState: GITHUB_ISSUE_STATE.OPEN,
      completedCount,
      activeCount,
      totalCount,
    };
  }

  const hasPendingProd = children.some((c) => c.deliveryState === 'delivery:merged-pending-prod');
  if (completedCount === totalCount && !hasPendingProd) {
    return {
      deliveryState: 'delivery:live-verified',
      boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:live-verified'],
      issueState: GITHUB_ISSUE_STATE.CLOSED,
      completedCount,
      activeCount,
      totalCount,
    };
  }

  const allMergedOrComplete = children.every(
    (c) => c.state === TRACKER_ISSUE_STATE.CLOSED || c.deliveryState === 'delivery:live-verified' || c.deliveryState === 'delivery:merged-pending-prod',
  );
  if (allMergedOrComplete && hasPendingProd) {
    return {
      deliveryState: 'delivery:merged-pending-prod',
      boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:merged-pending-prod'],
      issueState: GITHUB_ISSUE_STATE.OPEN,
      completedCount,
      activeCount,
      totalCount,
    };
  }

  if (activeCount > 0) {
    return {
      deliveryState: 'delivery:in-progress',
      boardColumn: DELIVERY_STATE_TO_PROJECT_STATUS['delivery:in-progress'],
      issueState: GITHUB_ISSUE_STATE.OPEN,
      completedCount,
      activeCount,
      totalCount,
    };
  }

  return {
    deliveryState: undefined,
    boardColumn: 'Backlog',
    issueState: 'open',
    completedCount,
    activeCount,
    totalCount,
  };
};

/** Maps a rolled-up `DeliveryState` to the canonical `DeliveryEvent` for provider-agnostic adapters. */
export const rollupDeliveryStateToEvent = (state: DeliveryState): DeliveryEvent => {
  if (state === 'delivery:live-verified') return 'live-verified';
  if (state === 'delivery:merged-pending-prod') return 'pr-merged';
  if (state === 'delivery:verification-failed') return 'verification-failed';
  if (state === 'delivery:remediating') return 'fix-pr-opened';
  return 'pr-opened';
};
