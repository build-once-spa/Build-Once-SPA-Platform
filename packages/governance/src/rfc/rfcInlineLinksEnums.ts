/** Closed-world enforcement modes for `rfc-inline-code-and-example-links`. */
export const RFC_INLINE_LINKS_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

const MODE_VALUES: ReadonlySet<string> = new Set(Object.values(RFC_INLINE_LINKS_MODE));

/** Runtime type guard for `RfcInlineLinksMode`. */
export const isRfcInlineLinksMode = (value: unknown): value is (typeof RFC_INLINE_LINKS_MODE)[keyof typeof RFC_INLINE_LINKS_MODE] =>
  typeof value === 'string' && MODE_VALUES.has(value);

/** Closed-world violation codes emitted by `checkRfcInlineLinks`. */
export const RFC_INLINE_LINK_VIOLATION_CODE = /*#__PURE__*/ Object.freeze({
  BUNDLED_EXAMPLES_DUMP: 'RFC_BUNDLED_EXAMPLES_DUMP',
  MISSING_RULE_HEADING: 'RFC_MISSING_RULE_HEADING',
  MISSING_INLINE_EXAMPLE_LINK: 'RFC_MISSING_INLINE_EXAMPLE_LINK',
} as const);

const CODE_VALUES: ReadonlySet<string> = new Set(Object.values(RFC_INLINE_LINK_VIOLATION_CODE));

/** Runtime type guard for `RfcInlineLinkViolationCode`. */
export const isRfcInlineLinkViolationCode = (value: unknown): value is (typeof RFC_INLINE_LINK_VIOLATION_CODE)[keyof typeof RFC_INLINE_LINK_VIOLATION_CODE] =>
  typeof value === 'string' && CODE_VALUES.has(value);
