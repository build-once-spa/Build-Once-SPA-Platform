/** Closed-world enforcement modes for governance lint and policy rules. */
export const RULE_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
  ENFORCE: 'enforce',
  AUDIT: 'audit',
} as const);

/** Enforcement mode for governance lint and policy rules. */
export type RuleMode = (typeof RULE_MODE)[keyof typeof RULE_MODE];

const RULE_MODE_VALUES: ReadonlySet<string> = new Set(Object.values(RULE_MODE));

/** Runtime type guard for `RuleMode`. */
export const isRuleMode = (value: unknown): value is RuleMode =>
  typeof value === 'string' && RULE_MODE_VALUES.has(value);

/** Closed-world severity levels emitted by governance rule findings. */
export const RULE_SEVERITY = /*#__PURE__*/ Object.freeze({
  ERROR: 'error',
  WARN: 'warn',
} as const);

/** Severity level emitted by a governance rule finding. */
export type RuleSeverity = (typeof RULE_SEVERITY)[keyof typeof RULE_SEVERITY];

const RULE_SEVERITY_VALUES: ReadonlySet<string> = new Set(Object.values(RULE_SEVERITY));

/** Runtime type guard for `RuleSeverity`. */
export const isRuleSeverity = (value: unknown): value is RuleSeverity =>
  typeof value === 'string' && RULE_SEVERITY_VALUES.has(value);
