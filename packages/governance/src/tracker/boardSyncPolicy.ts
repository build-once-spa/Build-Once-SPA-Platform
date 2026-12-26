import type { ProjectBoardSyncConfig } from '../config/types.ts';
import { DELIVERY_STATES } from './deliveryTypes.ts';
import type { DeliveryState } from './deliveryTypes.ts';

/** Canonical mapping from the 5 `delivery:*` lifecycle labels to GitHub Projects v2 Status column names. */
export const DEFAULT_DELIVERY_STATUS_MAPPING: Readonly<Record<DeliveryState, string>> = {
  'delivery:in-progress': 'In Progress',
  'delivery:merged-pending-prod': 'Merged (Pending Prod)',
  'delivery:verification-failed': 'Verification Failed',
  'delivery:remediating': 'Remediating',
  'delivery:live-verified': 'Live Verified',
};

/** Drift enforcement mode for delivery label/state/board parity checks. */
export type BoardParityMode = 'off' | 'warn' | 'enforce';

/** Fully resolved board-parity policy with defaults applied. */
export interface ResolvedBoardSyncPolicy {
  readonly projectIds: readonly string[];
  readonly ownerLogins: readonly string[];
  readonly statusMapping: Readonly<Record<DeliveryState, string>>;
  readonly backlogStatus: string;
  readonly normalizeLegacyClosedIssues: boolean;
  readonly enforceIssueState: boolean;
  readonly parityMode: BoardParityMode;
}

/** Deterministic reconciliation plan for one issue's delivery label, state, and board status projection. */
export interface DeliveryParityPlan {
  readonly deliveryLabels: readonly DeliveryState[];
  readonly ambiguous: boolean;
  readonly canonicalState?: DeliveryState;
  readonly labelToAdd?: DeliveryState;
  readonly labelsToRemove: readonly DeliveryState[];
  readonly targetIssueState: 'open' | 'closed';
  readonly issueStateDrift: boolean;
  readonly targetColumn?: string;
}

function dedupe(values: readonly (string | undefined)[]): readonly string[] {
  return [...new Set(values.map((value) => value?.trim() ?? '').filter(Boolean))];
}

/** Resolves `ticketSync.projectBoard` options with canonical defaults and legacy `projectId` compatibility. */
export function resolveBoardSyncPolicy(projectBoard?: ProjectBoardSyncConfig): ResolvedBoardSyncPolicy {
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
}

/** Deterministic planner inputs: issue state, labels, and optional merged-PR closing reference. */
export function planDeliveryParity(
  input: { readonly state: string; readonly labels: readonly string[]; readonly closedByMergedPr?: boolean },
  policy: ResolvedBoardSyncPolicy,
): DeliveryParityPlan {
  const labels = new Set(input.labels);
  const deliveryLabels = DELIVERY_STATES.filter((state) => labels.has(state));
  const issueState = input.state.toUpperCase() === 'CLOSED' ? 'closed' : 'open';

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
    if (issueState === 'closed' && current !== 'delivery:live-verified' && input.closedByMergedPr === true) {
      const liveState: DeliveryState = 'delivery:live-verified';
      return {
        deliveryLabels,
        ambiguous: false,
        canonicalState: liveState,
        labelToAdd: liveState,
        labelsToRemove: [current],
        targetIssueState: 'closed',
        issueStateDrift: false,
        targetColumn: policy.statusMapping[liveState],
      };
    }

    const targetIssueState = current === 'delivery:live-verified' ? 'closed' : 'open';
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

  if (issueState === 'closed') {
    const liveState: DeliveryState = 'delivery:live-verified';
    return {
      deliveryLabels,
      ambiguous: false,
      canonicalState: liveState,
      ...(policy.normalizeLegacyClosedIssues ? { labelToAdd: liveState } : {}),
      labelsToRemove: [],
      targetIssueState: 'closed',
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
}
