import type { ProjectBoardSyncConfig } from '#config/types/ticketSync.ts';
import { GITHUB_ISSUE_STATE } from '../audit/trackerIssueStateEnums.ts';
import { DELIVERY_STATES } from '../delivery/deliveryConstants.ts';
import type { DeliveryState } from '../types/delivery.ts';
import type { BoardParityMode, DeliveryParityPlan, ResolvedBoardSyncPolicy } from '../types/policy.ts';

export type { BoardParityMode, DeliveryParityPlan, ResolvedBoardSyncPolicy };

/** Canonical mapping from `delivery:*` lifecycle labels to GitHub Projects v2 Status column names. */
export const DEFAULT_DELIVERY_STATUS_MAPPING: Readonly<Record<DeliveryState, string>> = {
  'delivery:in-progress': 'In Progress',
  'delivery:pr-checks-running': 'In Progress',
  'delivery:ready-for-review': 'In Review',
  'delivery:merged-pending-prod': 'Merged (Pending Prod)',
  'delivery:verification-failed': 'Verification Failed',
  'delivery:remediating': 'Remediating',
  'delivery:live-verified': 'Live Verified',
};

const dedupe = (values: readonly (string | undefined)[]): readonly string[] => {
  return [...new Set(values.map((value) => value?.trim() ?? '').filter(Boolean))];
};

/** Resolves `ticketSync.projectBoard` options with canonical defaults and legacy `projectId` compatibility. */
export const resolveBoardSyncPolicy = (projectBoard?: ProjectBoardSyncConfig): ResolvedBoardSyncPolicy => {
  const projectIds = dedupe([
    ...(projectBoard?.projectIds ?? []),
    projectBoard?.projectId,
  ]);

  return {
    projectIds,
    ownerLogins: dedupe(projectBoard?.ownerLogins ?? []),
    statusMapping: { ...DEFAULT_DELIVERY_STATUS_MAPPING, ...(projectBoard?.statusMapping ?? {}) },
    backlogStatus: projectBoard?.backlogStatus?.trim() || 'Backlog',
    normalizeLegacyClosedIssues: projectBoard?.normalizeLegacyClosedIssues ?? true,
    enforceIssueState: projectBoard?.enforceIssueState ?? true,
    parityMode: projectBoard?.parityMode ?? 'enforce',
  };
};

/** Deterministic planner inputs: issue state, labels, and optional merged-PR closing reference. */
export const planDeliveryParity = (
  input: { readonly state: string; readonly labels: readonly string[]; readonly closedByMergedPr?: boolean },
  policy: ResolvedBoardSyncPolicy,
): DeliveryParityPlan => {
  const labels = new Set(input.labels);
  const deliveryLabels = DELIVERY_STATES.filter((state) => labels.has(state));
  const issueState = input.state.toUpperCase() === 'CLOSED' ? GITHUB_ISSUE_STATE.CLOSED : GITHUB_ISSUE_STATE.OPEN;

  if (deliveryLabels.length > 1) {
    return {
      deliveryLabels,
      ambiguous: true,
      labelsToRemove: [],
      targetIssueState: issueState,
      issueStateDrift: false,
    };
  }

  const current = deliveryLabels[0];
  if (current) {
    if (issueState === GITHUB_ISSUE_STATE.CLOSED && current !== 'delivery:live-verified' && input.closedByMergedPr === true) {
      const liveState: DeliveryState = 'delivery:live-verified';
      return {
        deliveryLabels,
        ambiguous: false,
        canonicalState: liveState,
        labelToAdd: liveState,
        labelsToRemove: [current],
        targetIssueState: GITHUB_ISSUE_STATE.CLOSED,
        issueStateDrift: false,
        targetColumn: policy.statusMapping[liveState],
      };
    }

    const targetIssueState = current === 'delivery:live-verified' ? GITHUB_ISSUE_STATE.CLOSED : GITHUB_ISSUE_STATE.OPEN;
    return {
      deliveryLabels,
      ambiguous: false,
      canonicalState: current,
      labelsToRemove: [],
      targetIssueState,
      issueStateDrift: issueState !== targetIssueState,
      targetColumn: policy.statusMapping[current],
    };
  }

  if (issueState === GITHUB_ISSUE_STATE.CLOSED) {
    const liveState: DeliveryState = 'delivery:live-verified';
    return {
      deliveryLabels,
      ambiguous: false,
      canonicalState: liveState,
      ...(policy.normalizeLegacyClosedIssues ? { labelToAdd: liveState } : {}),
      labelsToRemove: [],
      targetIssueState: GITHUB_ISSUE_STATE.CLOSED,
      issueStateDrift: false,
      targetColumn: policy.statusMapping[liveState],
    };
  }

  return {
    deliveryLabels,
    ambiguous: false,
    labelsToRemove: [],
    targetIssueState: 'open',
    issueStateDrift: false,
    targetColumn: policy.backlogStatus,
  };
};
