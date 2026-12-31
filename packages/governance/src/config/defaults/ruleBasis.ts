/**
 * Closed-world rule basis taxonomy aligned with `engineering-rfcs#229`.
 * Separates universal invariants, calibrated org defaults, and personal house style.
 */
export const RULE_BASIS = /*#__PURE__*/ Object.freeze({
  INVARIANT: 'invariant',
  ORG_RECOMMENDED: 'org-recommended',
  PERSONAL_PREFERENCE: 'personal-preference',
} as const);

/** Union of valid closed-world `RULE_BASIS` values. */
export type RuleBasis = (typeof RULE_BASIS)[keyof typeof RULE_BASIS];

const RULE_BASIS_VALUES: ReadonlySet<string> = new Set(Object.values(RULE_BASIS));

/** Runtime type guard for `RuleBasis`. */
export const isRuleBasis = (value: unknown): value is RuleBasis =>
  typeof value === 'string' && RULE_BASIS_VALUES.has(value);

/** Active `RuleBasis` tiers for the three basis-aligned governance presets. */
export const RULE_BASIS_PRESET_POLICY = /*#__PURE__*/ Object.freeze({
  brownfield: Object.freeze([RULE_BASIS.INVARIANT] as const),
  'org-recommended': Object.freeze([RULE_BASIS.INVARIANT, RULE_BASIS.ORG_RECOMMENDED] as const),
  'author-strict': Object.freeze([
    RULE_BASIS.INVARIANT,
    RULE_BASIS.ORG_RECOMMENDED,
    RULE_BASIS.PERSONAL_PREFERENCE,
  ] as const),
} as const);
