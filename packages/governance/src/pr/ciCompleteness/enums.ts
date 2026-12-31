/** Closed-world completeness verdict states for `check-ci-completeness`. */
export const CI_COMPLETENESS_STATE = /*#__PURE__*/ Object.freeze({
  COMPLETE_PASS: 'COMPLETE_PASS',
  PENDING: 'PENDING',
  MISSING_EXPECTED: 'MISSING_EXPECTED',
  FAILED: 'FAILED',
  SHA_MISMATCH: 'SHA_MISMATCH',
} as const);

const CI_COMPLETENESS_STATE_VALUES: ReadonlySet<string> = new Set(Object.values(CI_COMPLETENESS_STATE));

/** Runtime type guard for `CiCompletenessState`. */
export const isCiCompletenessState = (
  value: unknown,
): value is (typeof CI_COMPLETENESS_STATE)[keyof typeof CI_COMPLETENESS_STATE] =>
  typeof value === 'string' && CI_COMPLETENESS_STATE_VALUES.has(value);
