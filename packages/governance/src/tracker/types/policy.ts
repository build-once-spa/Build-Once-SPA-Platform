import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';
import type { DeliveryState } from './delivery.ts';

/** Drift enforcement mode for delivery label/state/board parity checks. */
export type BoardParityMode = EnforcementSeverity;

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

/** Drift enforcement mode for computed Priority Score fields and values. */
export type PriorityScoreMode = EnforcementSeverity;

/** Fully resolved computed Priority Score policy with canonical defaults applied. */
export interface ResolvedPriorityScorePolicy {
  readonly mode: PriorityScoreMode;
  readonly fieldName: string;
  readonly roiFieldName: string;
  readonly effortFieldName: string;
  readonly legacyFieldNames: readonly string[];
  readonly decimals: number;
  readonly reportRankAdvisory: boolean;
}

/** Outcome of computing `ROI / effort-days`; missing or invalid inputs are never guessed. */
export type PriorityScoreComputation =
  | { readonly ok: true; readonly score: number }
  | { readonly ok: false; readonly reason: 'missing-roi' | 'missing-effort' | 'invalid-roi' | 'invalid-effort' };

/** Candidate used to compute the default score-derived ordering. */
export interface PriorityScoreOrderCandidate {
  readonly repo: string;
  readonly issueNumber: number;
  readonly score: number;
  readonly roi: number;
  readonly effortDays: number;
}
