/** Frozen violation codes emitted by anti-metrics and fairness guardrails. */
export const ANTI_METRICS_VIOLATION_CODE = Object.freeze({
  WHOLE_FILE_LEGACY_PENALTY: 'WHOLE_FILE_LEGACY_PENALTY',
  SINGLE_METRIC_RANKING: 'SINGLE_METRIC_RANKING',
  PUNITIVE_COLLABORATION_SCORE: 'PUNITIVE_COLLABORATION_SCORE',
  INSUFFICIENT_PERIODS: 'INSUFFICIENT_PERIODS',
  COACHING_CONTAMINATION: 'COACHING_CONTAMINATION',
  INVALID_INPUT: 'INVALID_INPUT',
} as const);

const VIOLATION_CODE_SET = new Set<string>(Object.values(ANTI_METRICS_VIOLATION_CODE));

/** Type guard for `ANTI_METRICS_VIOLATION_CODE` values. */
export const isAntiMetricsViolationCode = (
  value: unknown,
): value is (typeof ANTI_METRICS_VIOLATION_CODE)[keyof typeof ANTI_METRICS_VIOLATION_CODE] =>
  typeof value === 'string' && VIOLATION_CODE_SET.has(value);
