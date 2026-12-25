import type { ResolvedBoardSyncPolicy } from './boardSyncPolicy.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { ParentSyncResult, TrackerFetchLike } from './types.ts';
import type {
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationStage,
  VerificationTier,
} from './verificationLedger.ts';

/** Canonical ordered list of the 5 mutually exclusive ticket delivery lifecycle states. */
export const DELIVERY_STATES = [
  'delivery:in-progress',
  'delivery:merged-pending-prod',
  'delivery:verification-failed',
  'delivery:remediating',
  'delivery:live-verified',
] as const;

/** Union type of the 5 deterministic ticket delivery lifecycle labels. */
export type DeliveryState = (typeof DELIVERY_STATES)[number];

/** Canonical list of lifecycle events driving deterministic ticket delivery transitions. */
export const DELIVERY_EVENTS = [
  'pr-opened',
  'pr-merged',
  'verification-failed',
  'fix-pr-opened',
  'live-verified',
] as const;

/** Union type of lifecycle events accepted by `computeDeliveryTransition`. */
export type DeliveryEvent = (typeof DELIVERY_EVENTS)[number];

/** GitHub label metadata used when auto-ensuring `delivery:*` labels on a repository. */
export interface DeliveryLabelSpec {
  readonly name: DeliveryState;
  readonly color: string;
  readonly description: string;
}

/** Deterministic GitHub label palette and descriptions for every `DeliveryState`. */
export const DELIVERY_LABEL_SPECS: Readonly<Record<DeliveryState, DeliveryLabelSpec>> = {
  'delivery:in-progress': {
    name: 'delivery:in-progress',
    color: '1d76db',
    description: 'Implementation PR is open and awaiting review/merge.',
  },
  'delivery:merged-pending-prod': {
    name: 'delivery:merged-pending-prod',
    color: 'fbca04',
    description: 'Merged to main; awaiting live origin or registry verification.',
  },
  'delivery:verification-failed': {
    name: 'delivery:verification-failed',
    color: 'd93f0b',
    description: 'Post-deploy or live regression failed; issue reopened for remediation.',
  },
  'delivery:remediating': {
    name: 'delivery:remediating',
    color: 'e99695',
    description: 'Remediation PR is open to resolve a post-deploy verification failure.',
  },
  'delivery:live-verified': {
    name: 'delivery:live-verified',
    color: '0e8a16',
    description: 'Verified live in production or published registry; safe to close.',
  },
};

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
