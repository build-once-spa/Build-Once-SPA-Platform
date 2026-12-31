/** Closed-world enforcement modes for `mermaid-mobile-safe`. */
export const MERMAID_CHECK_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

const MERMAID_MODE_VALUES: ReadonlySet<string> = new Set(Object.values(MERMAID_CHECK_MODE));

/** Runtime type guard for `MermaidCheckMode`. */
export const isMermaidCheckMode = (value: unknown): value is (typeof MERMAID_CHECK_MODE)[keyof typeof MERMAID_CHECK_MODE] =>
  typeof value === 'string' && MERMAID_MODE_VALUES.has(value);

/** Closed-world violation codes emitted by `checkMermaidMobileSafe`. */
export const MERMAID_VIOLATION_CODE = /*#__PURE__*/ Object.freeze({
  HTML_TAG: 'MERMAID_HTML_TAG',
  RAW_NEWLINE_ESCAPE: 'MERMAID_RAW_NEWLINE_ESCAPE',
  UNQUOTED_EDGE_PUNCTUATION: 'MERMAID_UNQUOTED_EDGE_PUNCTUATION',
  INNER_SUBGRAPH_DIRECTION: 'MERMAID_INNER_SUBGRAPH_DIRECTION',
  NON_ASCII_OPERATOR: 'MERMAID_NON_ASCII_OPERATOR',
} as const);

const MERMAID_CODE_VALUES: ReadonlySet<string> = new Set(Object.values(MERMAID_VIOLATION_CODE));

/** Runtime type guard for `MermaidViolationCode`. */
export const isMermaidViolationCode = (value: unknown): value is (typeof MERMAID_VIOLATION_CODE)[keyof typeof MERMAID_VIOLATION_CODE] =>
  typeof value === 'string' && MERMAID_CODE_VALUES.has(value);
