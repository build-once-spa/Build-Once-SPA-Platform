import { createEnumGuard, freezeEnumValues } from '@build-once-spa/contracts/enums';

/** Closed-world mutually exclusive ticket delivery lifecycle states. */
export const DELIVERY_STATE = /*#__PURE__*/ Object.freeze({
  IN_PROGRESS: 'delivery:in-progress',
  PR_CHECKS_RUNNING: 'delivery:pr-checks-running',
  READY_FOR_REVIEW: 'delivery:ready-for-review',
  MERGED_PENDING_PROD: 'delivery:merged-pending-prod',
  VERIFICATION_FAILED: 'delivery:verification-failed',
  REMEDIATING: 'delivery:remediating',
  LIVE_VERIFIED: 'delivery:live-verified',
} as const);

/** Closed-world lifecycle events driving deterministic ticket delivery transitions. */
export const DELIVERY_EVENT = /*#__PURE__*/ Object.freeze({
  PR_OPENED: 'pr-opened',
  PR_SYNC: 'pr-sync',
  PR_CHECKS_RUNNING: 'pr-checks-running',
  READY_FOR_REVIEW: 'ready-for-review',
  PR_MERGED: 'pr-merged',
  VERIFICATION_FAILED: 'verification-failed',
  FIX_PR_OPENED: 'fix-pr-opened',
  LIVE_VERIFIED: 'live-verified',
} as const);

/** Closed-world verification tiers ranked by fidelity trust (`qa > dev > agentic`). */
export const VERIFICATION_TIER = /*#__PURE__*/ Object.freeze({
  AGENTIC: 'agentic',
  DEV: 'dev',
  QA: 'qa',
} as const);

/** Closed-world minimum verification floor policies (`'all'` and `'qa'` both require all 3 tiers). */
export const VERIFICATION_FLOOR = /*#__PURE__*/ Object.freeze({
  AGENTIC: 'agentic',
  DEV: 'dev',
  QA: 'qa',
  ALL: 'all',
} as const);

type DeliveryState = (typeof DELIVERY_STATE)[keyof typeof DELIVERY_STATE];
type DeliveryEvent = (typeof DELIVERY_EVENT)[keyof typeof DELIVERY_EVENT];
type VerificationTier = (typeof VERIFICATION_TIER)[keyof typeof VERIFICATION_TIER];
type VerificationFloor = (typeof VERIFICATION_FLOOR)[keyof typeof VERIFICATION_FLOOR];

/** GitHub label metadata used when auto-ensuring `delivery:*` labels on a repository. */
export interface DeliveryLabelSpec {
  readonly name: DeliveryState;
  readonly color: string;
  readonly description: string;
}

/** Runtime type guard for `DeliveryState`. */
export const isDeliveryState: (value: unknown) => value is DeliveryState =
  createEnumGuard(DELIVERY_STATE);

/** Runtime type guard for `DeliveryEvent`. */
export const isDeliveryEvent: (value: unknown) => value is DeliveryEvent =
  createEnumGuard(DELIVERY_EVENT);

/** Runtime type guard for `VerificationTier`. */
export const isVerificationTier: (value: unknown) => value is VerificationTier =
  createEnumGuard(VERIFICATION_TIER);

/** Runtime type guard for `VerificationFloor`. */
export const isVerificationFloor: (value: unknown) => value is VerificationFloor =
  createEnumGuard(VERIFICATION_FLOOR);

/** Canonical ordered list of the mutually exclusive ticket delivery lifecycle states. */
export const DELIVERY_STATES: readonly DeliveryState[] = freezeEnumValues(DELIVERY_STATE);

/** Canonical list of lifecycle events driving deterministic ticket delivery transitions. */
export const DELIVERY_EVENTS: readonly DeliveryEvent[] = freezeEnumValues(DELIVERY_EVENT);

/** Deterministic GitHub label palette and descriptions for every `DeliveryState`. */
export const DELIVERY_LABEL_SPECS: Readonly<Record<DeliveryState, DeliveryLabelSpec>> = {
  'delivery:in-progress': {
    name: 'delivery:in-progress',
    color: '1d76db',
    description: 'Implementation PR is open and awaiting review/merge.',
  },
  'delivery:pr-checks-running': {
    name: 'delivery:pr-checks-running',
    color: '5319e7',
    description: 'Local checks verified and pushed; remote CI checks are running.',
  },
  'delivery:ready-for-review': {
    name: 'delivery:ready-for-review',
    color: '2ea44f',
    description: 'All required remote CI checks passed; PR is ready for human review/merge.',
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

/** Ordered verification tiers ranked by fidelity trust (`QA > dev > agentic`). */
export const VERIFICATION_TIERS: readonly VerificationTier[] = freezeEnumValues(VERIFICATION_TIER);

/** Numeric fidelity-trust rank for each verification tier (`qa > dev > agentic`). */
export const VERIFICATION_TIER_RANK: Readonly<Record<VerificationTier, number>> = Object.freeze({
  [VERIFICATION_TIER.AGENTIC]: 1,
  [VERIFICATION_TIER.DEV]: 2,
  [VERIFICATION_TIER.QA]: 3,
});

/** Supported verification floor policies (`'all'` and `'qa'` both require all 3 tiers). */
export const VERIFICATION_FLOORS: readonly VerificationFloor[] = freezeEnumValues(VERIFICATION_FLOOR);

/** Lifecycle verification stage (`pre-prod` promotion gate vs `post-prod` completion gate). */
export const VERIFICATION_STAGES = Object.freeze(['pre-prod', 'post-prod'] as const);

/** Supported delivery terminal modes (`live-verified` default vs `merge-terminal`). */
export const DELIVERY_MODES = Object.freeze(['live-verified', 'merge-terminal'] as const);

/** Closed-world outcome statuses for a single tier verification entry. */
export const VERIFICATION_STATUS = /*#__PURE__*/ Object.freeze({
  PASS: 'pass',
  FAIL: 'fail',
} as const);

/** Ordered list of supported verification outcome statuses. */
export const VERIFICATION_STATUSES: readonly ('pass' | 'fail')[] = freezeEnumValues(VERIFICATION_STATUS);

/** Runtime type guard for `VerificationStatus`. */
export const isVerificationStatus: (value: unknown) => value is 'pass' | 'fail' =
  createEnumGuard(VERIFICATION_STATUS);

/** Default HTML marker anchoring the idempotent verification ledger comment. */
export const DEFAULT_VERIFICATION_LEDGER_MARKER = '<!-- bos-verification-ledger -->';
