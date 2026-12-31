/** Closed-world enforcement modes for `checkDeprecationDiscipline`. */
export const DEPRECATION_CHECK_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

const MODE_VALUES: ReadonlySet<string> = new Set(Object.values(DEPRECATION_CHECK_MODE));

/** Runtime type guard for `DeprecationCheckMode`. */
export const isDeprecationCheckMode = (
  value: unknown,
): value is (typeof DEPRECATION_CHECK_MODE)[keyof typeof DEPRECATION_CHECK_MODE] =>
  typeof value === 'string' && MODE_VALUES.has(value);

/** Closed-world violation codes emitted by `checkDeprecationDiscipline`. */
export const DEPRECATION_VIOLATION_CODE = /*#__PURE__*/ Object.freeze({
  MISSING_REPLACEMENT: 'MISSING_REPLACEMENT',
  MISSING_SUNSET: 'MISSING_SUNSET',
  EXPIRED_SUNSET: 'EXPIRED_SUNSET',
  SELF_DEPRECATED_IMPORT: 'SELF_DEPRECATED_IMPORT',
} as const);

const CODE_VALUES: ReadonlySet<string> = new Set(Object.values(DEPRECATION_VIOLATION_CODE));

/** Runtime type guard for `DeprecationViolationCode`. */
export const isDeprecationViolationCode = (
  value: unknown,
): value is (typeof DEPRECATION_VIOLATION_CODE)[keyof typeof DEPRECATION_VIOLATION_CODE] =>
  typeof value === 'string' && CODE_VALUES.has(value);
