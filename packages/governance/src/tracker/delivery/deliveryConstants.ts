import type { DeliveryEvent, DeliveryLabelSpec, DeliveryState } from '../types/delivery.ts';
import type {
  DeliveryMode,
  VerificationFloor,
  VerificationStage,
  VerificationStatus,
  VerificationTier,
} from '../types/verification.ts';

/** Canonical ordered list of the mutually exclusive ticket delivery lifecycle states. */
export const DELIVERY_STATES: readonly DeliveryState[] = [
  'delivery:in-progress',
  'delivery:pr-checks-running',
  'delivery:ready-for-review',
  'delivery:merged-pending-prod',
  'delivery:verification-failed',
  'delivery:remediating',
  'delivery:live-verified',
];

/** Canonical list of lifecycle events driving deterministic ticket delivery transitions. */
export const DELIVERY_EVENTS: readonly DeliveryEvent[] = [
  'pr-opened',
  'pr-sync',
  'pr-checks-running',
  'ready-for-review',
  'pr-merged',
  'verification-failed',
  'fix-pr-opened',
  'live-verified',
];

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
export const VERIFICATION_TIERS: readonly VerificationTier[] = ['agentic', 'dev', 'qa'];

/** Numeric fidelity-trust rank for each verification tier (`qa > dev > agentic`). */
export const VERIFICATION_TIER_RANK: Readonly<Record<VerificationTier, number>> = {
  agentic: 1,
  dev: 2,
  qa: 3,
};

/** Supported verification floor policies (`'all'` and `'qa'` both require all 3 tiers). */
export const VERIFICATION_FLOORS: readonly VerificationFloor[] = ['agentic', 'dev', 'qa', 'all'];

/** Lifecycle verification stage (`pre-prod` promotion gate vs `post-prod` completion gate). */
export const VERIFICATION_STAGES: readonly VerificationStage[] = ['pre-prod', 'post-prod'];

/** Supported delivery terminal modes (`live-verified` default vs `merge-terminal`). */
export const DELIVERY_MODES: readonly DeliveryMode[] = ['live-verified', 'merge-terminal'];

/** Closed-world outcome statuses for a single tier verification entry. */
export const VERIFICATION_STATUS = /*#__PURE__*/ Object.freeze({
  PASS: 'pass',
  FAIL: 'fail',
} as const satisfies Record<string, VerificationStatus>);

/** Ordered list of supported verification outcome statuses. */
export const VERIFICATION_STATUSES: readonly VerificationStatus[] = Object.values(VERIFICATION_STATUS);

const VERIFICATION_STATUS_VALUES: ReadonlySet<string> = new Set(VERIFICATION_STATUSES);

/** Runtime type guard for `VerificationStatus`. */
export const isVerificationStatus = (value: unknown): value is VerificationStatus =>
  typeof value === 'string' && VERIFICATION_STATUS_VALUES.has(value);

/** Default HTML marker anchoring the idempotent verification ledger comment. */
export const DEFAULT_VERIFICATION_LEDGER_MARKER = '<!-- bos-verification-ledger -->';
