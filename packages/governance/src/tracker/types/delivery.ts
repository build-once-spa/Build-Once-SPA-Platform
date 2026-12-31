import type { ResolvedBoardSyncPolicy } from './policy.ts';
import type { GitHubTokenProvider, ParentSyncResult, TrackerFetchLike } from './tracker.ts';
import type {
  DeliveryMode,
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationStage,
  VerificationTier,
} from './verification.ts';

/** Union type of the deterministic ticket delivery lifecycle labels. */
export type DeliveryState =
  | 'delivery:in-progress'
  | 'delivery:pr-checks-running'
  | 'delivery:ready-for-review'
  | 'delivery:merged-pending-prod'
  | 'delivery:verification-failed'
  | 'delivery:remediating'
  | 'delivery:live-verified';

/** Union type of lifecycle events accepted by `computeDeliveryTransition`. */
export type DeliveryEvent =
  | 'pr-opened'
  | 'pr-sync'
  | 'pr-checks-running'
  | 'ready-for-review'
  | 'pr-merged'
  | 'verification-failed'
  | 'fix-pr-opened'
  | 'live-verified';

/** GitHub label metadata used when auto-ensuring `delivery:*` labels on a repository. */
export interface DeliveryLabelSpec {
  readonly name: DeliveryState;
  readonly color: string;
  readonly description: string;
}

/** Input parameters for the pure deterministic delivery lifecycle transition planner. */
export interface DeliveryTransitionInput {
  readonly currentState?: DeliveryState;
  readonly event: DeliveryEvent;
  readonly issueWasClosed?: boolean;
  readonly runUrl?: string;
  readonly commitSha?: string;
  readonly liveUrl?: string;
  readonly packageSpec?: string;
  readonly failureReason?: string;
  readonly verificationTier?: VerificationTier;
  readonly verificationStage?: VerificationStage;
  readonly verifier?: string;
  readonly verificationFloor?: VerificationFloor;
  readonly verificationEvaluation?: VerificationFloorEvaluation;
  readonly deliveryMode?: DeliveryMode;
  readonly autoVerifyOnMerge?: boolean;
}

/** Deterministic mutation plan produced by `computeDeliveryTransition`. */
export interface DeliveryTransitionPlan {
  readonly previousState?: DeliveryState;
  readonly nextState: DeliveryState;
  readonly labelToAdd: DeliveryState;
  readonly labelsToRemove: readonly DeliveryState[];
  readonly reopenIssue: boolean;
  readonly closeIssue: boolean;
  readonly commentBody?: string;
  readonly verification?: VerificationFloorEvaluation;
}

/** Parameters for applying a deterministic delivery lifecycle transition to GitHub issues. */
export interface ApplyDeliveryTransitionOptions {
  readonly owner: string;
  readonly repo: string;
  readonly event: DeliveryEvent;
  readonly issues?: readonly number[];
  readonly sourceText?: string;
  readonly fromCommitSha?: string;
  readonly includePendingProd?: boolean;
  readonly commitSha?: string;
  readonly runUrl?: string;
  readonly liveUrl?: string;
  readonly packageSpec?: string;
  readonly failureReason?: string;
  readonly verificationTier?: VerificationTier;
  readonly verificationStage?: VerificationStage;
  readonly verifier?: string;
  readonly verificationFloor?: VerificationFloor;
  readonly ledgerCommentMarker?: string;
  readonly deliveryMode?: DeliveryMode;
  readonly autoVerifyOnMerge?: boolean;
  readonly dryRun?: boolean;
  readonly syncProjects?: boolean;
  readonly cascadeParentRollup?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly boardPolicy?: ResolvedBoardSyncPolicy;
  readonly extraProjectIds?: readonly string[];
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Per-issue outcome returned by `applyDeliveryTransitionToGithub`. */
export interface DeliveryIssueActionResult {
  readonly issueNumber: number;
  readonly plan: DeliveryTransitionPlan;
  readonly mutated: boolean;
  readonly syncedProjects?: number;
  readonly verification?: VerificationFloorEvaluation;
}

/** Aggregated report returned by `applyDeliveryTransitionToGithub`. */
export interface ApplyDeliveryTransitionReport {
  readonly ok: boolean;
  readonly repo: string;
  readonly event: DeliveryEvent;
  readonly dryRun: boolean;
  readonly results: readonly DeliveryIssueActionResult[];
  readonly parentRollups?: readonly ParentSyncResult[];
  readonly boardSync?: {
    readonly boardsScanned: number;
    readonly itemsScanned: number;
    readonly itemsUpdated: number;
    readonly skippedProjects?: readonly string[];
    readonly skippedReason?: string;
  };
}
