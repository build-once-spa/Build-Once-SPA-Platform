/** Output schema version for anti-metrics and fairness guardrail artifacts. */
export const ANTI_METRICS_SCHEMA_VERSION = '1.0' as const;

/** Frozen legacy-assessment scopes (`changed-lines` vs `whole-file`). */
export const LEGACY_ASSESSMENT_SCOPE = Object.freeze({
  CHANGED_LINES: 'changed-lines',
  WHOLE_FILE: 'whole-file',
} as const);

const LEGACY_SCOPE_SET = new Set<string>(Object.values(LEGACY_ASSESSMENT_SCOPE));

/** Type guard for `LEGACY_ASSESSMENT_SCOPE` values. */
export const isLegacyAssessmentScope = (
  value: unknown,
): value is (typeof LEGACY_ASSESSMENT_SCOPE)[keyof typeof LEGACY_ASSESSMENT_SCOPE] =>
  typeof value === 'string' && LEGACY_SCOPE_SET.has(value);
