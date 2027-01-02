import type { VERIFICATION_FLOOR, VERIFICATION_TIER } from '../delivery/deliveryConstants.ts';

/** Union of supported verification tiers ranked by fidelity trust (`qa > dev > agentic`). */
export type VerificationTier = (typeof VERIFICATION_TIER)[keyof typeof VERIFICATION_TIER];

/** Configurable minimum verification floor (`'agentic'` default; `'all'`/`'qa'` gold standard). */
export type VerificationFloor = (typeof VERIFICATION_FLOOR)[keyof typeof VERIFICATION_FLOOR];

/** Lifecycle verification stage (`pre-prod` promotion gate vs `post-prod` completion gate). */
export type VerificationStage = 'pre-prod' | 'post-prod';

/** Outcome status of a single tier verification entry. */
export type VerificationStatus = 'pass' | 'fail';

/** Configurable tiered verification policy under `delivery.verification`. */
export interface DeliveryVerificationConfig {
  readonly floor?: VerificationFloor;
  readonly preProdFloor?: VerificationFloor;
  readonly postProdFloor?: VerificationFloor;
  readonly ledgerCommentMarker?: string;
}

/** Delivery terminal mode (`live-verified` waits for post-deploy verification; `merge-terminal` auto-verifies on merge). */
export type DeliveryMode = 'live-verified' | 'merge-terminal';

/** Top-level delivery lifecycle configuration under `GovernanceConfig.delivery`. */
export interface DeliveryConfig {
  readonly deliveryMode?: DeliveryMode;
  readonly verification?: DeliveryVerificationConfig;
}

/** Single SHA-bound verification entry recorded in a work item's verification ledger. */
export interface VerificationRecord {
  readonly stage: VerificationStage;
  readonly tier: VerificationTier;
  readonly status: VerificationStatus;
  readonly commitSha: string;
  readonly verifier: string;
  readonly recordedAt: string;
  readonly evidenceUrl?: string;
}

/** Structured collection of verification records persisted on a work item. */
export interface VerificationLedger {
  readonly entries: readonly VerificationRecord[];
}

/** Result of evaluating a SHA-bound verification ledger against a configured floor. */
export interface VerificationFloorEvaluation {
  readonly stage: VerificationStage;
  readonly commitSha: string;
  readonly floor: VerificationFloor;
  readonly requiredTiers: readonly VerificationTier[];
  readonly passedTiers: readonly VerificationTier[];
  readonly missingTiers: readonly VerificationTier[];
  readonly failedTiers: readonly VerificationTier[];
  readonly satisfied: boolean;
}
