/** Closed-world four-tier cost taxonomy ordered from `$0` sovereign local to metered burst. */
export const COST_CLASS = /*#__PURE__*/ Object.freeze({
  C0_LOCAL_FREE: 'C0_LOCAL_FREE',
  C1_HOSTED_FREE: 'C1_HOSTED_FREE',
  C2_SUBSCRIPTION_INCLUDED: 'C2_SUBSCRIPTION_INCLUDED',
  C3_PAYG_METERED: 'C3_PAYG_METERED',
} as const);

/** Four-tier cost taxonomy ordered from `$0` sovereign local to metered burst. */
export type CostClass = (typeof COST_CLASS)[keyof typeof COST_CLASS];

const COST_CLASS_VALUES: ReadonlySet<string> = new Set(Object.values(COST_CLASS));

/** Runtime type guard for `CostClass`. */
export const isCostClass = (value: unknown): value is CostClass =>
  typeof value === 'string' && COST_CLASS_VALUES.has(value);

/** Closed-world operational freedom & regional availability taxonomy (`F0`–`F3`). */
export const FREEDOM_TIER = /*#__PURE__*/ Object.freeze({
  F0_HEAVILY_GATED: 'F0_HEAVILY_GATED',
  F1_MANAGED_COMMERCIAL: 'F1_MANAGED_COMMERCIAL',
  F2_OPEN_ROUTED_API: 'F2_OPEN_ROUTED_API',
  F3_SOVEREIGN_LOCAL: 'F3_SOVEREIGN_LOCAL',
} as const);

/** Four-tier operational freedom & regional availability taxonomy (`F0`–`F3`). */
export type FreedomTier = (typeof FREEDOM_TIER)[keyof typeof FREEDOM_TIER];

const FREEDOM_TIER_VALUES: ReadonlySet<string> = new Set(Object.values(FREEDOM_TIER));

/** Runtime type guard for `FreedomTier`. */
export const isFreedomTier = (value: unknown): value is FreedomTier =>
  typeof value === 'string' && FREEDOM_TIER_VALUES.has(value);
