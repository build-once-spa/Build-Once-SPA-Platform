/** Frozen metric signal kinds recognized in level-decision evaluations. */
export const METRIC_SIGNAL_KIND = Object.freeze({
  COMMIT_COUNT: 'commit-count',
  LOC_CHURN: 'loc-churn',
  REVIEW_THROUGHPUT: 'review-throughput',
  DESIGN_IMPACT: 'design-impact',
  RELIABILITY_OUTCOME: 'reliability-outcome',
  COLLABORATION_SUPPORT: 'collaboration-support',
} as const);

const SIGNAL_KIND_SET = new Set<string>(Object.values(METRIC_SIGNAL_KIND));

/** Type guard for `METRIC_SIGNAL_KIND` values. */
export const isMetricSignalKind = (
  value: unknown,
): value is (typeof METRIC_SIGNAL_KIND)[keyof typeof METRIC_SIGNAL_KIND] =>
  typeof value === 'string' && SIGNAL_KIND_SET.has(value);

/** Frozen evaluation tracks separating raw coaching anchors from calibrated official levels. */
export const EVALUATION_TRACK = Object.freeze({
  COACHING_RAW: 'coaching-raw',
  CALIBRATED_OFFICIAL: 'calibrated-official',
} as const);

const EVALUATION_TRACK_SET = new Set<string>(Object.values(EVALUATION_TRACK));

/** Type guard for `EVALUATION_TRACK` values. */
export const isEvaluationTrack = (
  value: unknown,
): value is (typeof EVALUATION_TRACK)[keyof typeof EVALUATION_TRACK] =>
  typeof value === 'string' && EVALUATION_TRACK_SET.has(value);
