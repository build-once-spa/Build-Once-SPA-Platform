/** Frozen language identifiers supported by language-aware sophistication patterns. */
export const SOPH_LANGUAGE = Object.freeze({
  TYPESCRIPT: 'typescript',
  JAVASCRIPT: 'javascript',
  PYTHON: 'python',
  GO: 'go',
  JAVA: 'java',
  RUST: 'rust',
  UNKNOWN: 'unknown',
} as const);

const LANGUAGE_SET = new Set<string>(Object.values(SOPH_LANGUAGE));

/** Type guard for `SOPH_LANGUAGE` values. */
export const isSophLanguage = (
  value: unknown,
): value is (typeof SOPH_LANGUAGE)[keyof typeof SOPH_LANGUAGE] =>
  typeof value === 'string' && LANGUAGE_SET.has(value);

/** Frozen typed error codes emitted by sophistication attribution validation and evaluation. */
export const SOPH_ATTRIBUTION_ERROR_CODE = Object.freeze({
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_CONFIG: 'INVALID_CONFIG',
  UNSUPPORTED_SCHEMA: 'UNSUPPORTED_SCHEMA',
  MISSING_FIRST_AUTHOR: 'MISSING_FIRST_AUTHOR',
} as const);

const ERROR_CODE_SET = new Set<string>(Object.values(SOPH_ATTRIBUTION_ERROR_CODE));

/** Type guard for `SOPH_ATTRIBUTION_ERROR_CODE` values. */
export const isSophAttributionErrorCode = (
  value: unknown,
): value is (typeof SOPH_ATTRIBUTION_ERROR_CODE)[keyof typeof SOPH_ATTRIBUTION_ERROR_CODE] =>
  typeof value === 'string' && ERROR_CODE_SET.has(value);
