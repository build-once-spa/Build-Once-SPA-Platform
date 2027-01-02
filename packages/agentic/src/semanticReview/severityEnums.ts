/** Closed-world severity levels for semantic review findings. */
export const SEMANTIC_REVIEW_SEVERITY = /*#__PURE__*/ Object.freeze({
  INFO: 'info',
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const);

/** Allowed severity levels for semantic review findings. */
export type SemanticReviewSeverity = (typeof SEMANTIC_REVIEW_SEVERITY)[keyof typeof SEMANTIC_REVIEW_SEVERITY];

const SEMANTIC_REVIEW_SEVERITY_VALUES: ReadonlySet<string> = new Set(Object.values(SEMANTIC_REVIEW_SEVERITY));

/** Runtime type guard for `SemanticReviewSeverity`. */
export const isSemanticReviewSeverity = (value: unknown): value is SemanticReviewSeverity =>
  typeof value === 'string' && SEMANTIC_REVIEW_SEVERITY_VALUES.has(value);
