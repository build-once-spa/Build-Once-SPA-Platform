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

/** Closed-world diagram kinds tracked by `checkMermaidMobileSafe`. */
export const MERMAID_DIAGRAM_KIND = /*#__PURE__*/ Object.freeze({
  UNKNOWN: 'unknown',
  FLOWCHART: 'flowchart',
  SEQUENCE: 'sequence',
} as const);

const MERMAID_DIAGRAM_KIND_VALUES: ReadonlySet<string> = new Set(Object.values(MERMAID_DIAGRAM_KIND));

/** Runtime type guard for `MermaidDiagramKind`. */
export const isMermaidDiagramKind = (
  value: unknown,
): value is (typeof MERMAID_DIAGRAM_KIND)[keyof typeof MERMAID_DIAGRAM_KIND] =>
  typeof value === 'string' && MERMAID_DIAGRAM_KIND_VALUES.has(value);

/** Closed-world violation codes emitted by `checkMermaidMobileSafe`. */
export const MERMAID_VIOLATION_CODE = /*#__PURE__*/ Object.freeze({
  HTML_TAG: 'MERMAID_HTML_TAG',
  RAW_NEWLINE_ESCAPE: 'MERMAID_RAW_NEWLINE_ESCAPE',
  UNQUOTED_EDGE_PUNCTUATION: 'MERMAID_UNQUOTED_EDGE_PUNCTUATION',
  QUOTED_EDGE_PUNCTUATION: 'MERMAID_QUOTED_EDGE_PUNCTUATION',
  INNER_SUBGRAPH_DIRECTION: 'MERMAID_INNER_SUBGRAPH_DIRECTION',
  NON_ASCII_OPERATOR: 'MERMAID_NON_ASCII_OPERATOR',
  SEQUENCE_SEMICOLON: 'MERMAID_SEQUENCE_SEMICOLON',
  SEQUENCE_HASH_COLLISION: 'MERMAID_SEQUENCE_HASH_COLLISION',
  SEQUENCE_QUOTED_ALIAS: 'MERMAID_SEQUENCE_QUOTED_ALIAS',
  SEQUENCE_RAW_OPERATOR: 'MERMAID_SEQUENCE_RAW_OPERATOR',
} as const);

const MERMAID_CODE_VALUES: ReadonlySet<string> = new Set(Object.values(MERMAID_VIOLATION_CODE));

/** Runtime type guard for `MermaidViolationCode`. */
export const isMermaidViolationCode = (value: unknown): value is (typeof MERMAID_VIOLATION_CODE)[keyof typeof MERMAID_VIOLATION_CODE] =>
  typeof value === 'string' && MERMAID_CODE_VALUES.has(value);
