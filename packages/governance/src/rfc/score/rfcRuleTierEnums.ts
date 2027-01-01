/** Closed-world RFC 2119 requirement severity tiers for executable compliance rules. */
export const RFC_RULE_TIER = /*#__PURE__*/ Object.freeze({
  MUST: 'MUST',
  SHOULD: 'SHOULD',
  MAY: 'MAY',
} as const);

/** RFC 2119 requirement severity tier for an executable compliance rule. */
export type RfcRuleTier = (typeof RFC_RULE_TIER)[keyof typeof RFC_RULE_TIER];

const RFC_RULE_TIER_VALUES: ReadonlySet<string> = new Set(Object.values(RFC_RULE_TIER));

/** Runtime type guard for `RfcRuleTier`. */
export const isRfcRuleTier = (value: unknown): value is RfcRuleTier =>
  typeof value === 'string' && RFC_RULE_TIER_VALUES.has(value);
