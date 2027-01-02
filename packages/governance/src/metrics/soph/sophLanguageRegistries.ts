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

/** Typed error code union for sophistication attribution failures. */
export type SophAttributionErrorCode =
  (typeof SOPH_ATTRIBUTION_ERROR_CODE)[keyof typeof SOPH_ATTRIBUTION_ERROR_CODE];

/** Metadata descriptor coupled to each `SophAttributionErrorCode`. */
export interface SophAttributionErrorDescriptor {
  readonly code: SophAttributionErrorCode;
  readonly title: string;
  readonly defaultMessage: string;
}

/** Exhaustive frozen descriptor registry for `SophAttributionErrorCode`. */
export const SOPH_ATTRIBUTION_ERROR_REGISTRY: Readonly<
  Record<SophAttributionErrorCode, SophAttributionErrorDescriptor>
> = Object.freeze({
  INVALID_INPUT: Object.freeze({
    code: SOPH_ATTRIBUTION_ERROR_CODE.INVALID_INPUT,
    title: 'Invalid Attribution Input',
    defaultMessage: 'Sophistication attribution input payload is malformed.',
  }),
  INVALID_CONFIG: Object.freeze({
    code: SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG,
    title: 'Invalid Attribution Config',
    defaultMessage: 'Sophistication attribution policy configuration is invalid.',
  }),
  UNSUPPORTED_SCHEMA: Object.freeze({
    code: SOPH_ATTRIBUTION_ERROR_CODE.UNSUPPORTED_SCHEMA,
    title: 'Unsupported Attribution Schema',
    defaultMessage: 'Sophistication attribution schemaVersion is unsupported.',
  }),
  MISSING_FIRST_AUTHOR: Object.freeze({
    code: SOPH_ATTRIBUTION_ERROR_CODE.MISSING_FIRST_AUTHOR,
    title: 'Missing First Author',
    defaultMessage: 'Modified file is missing a first-author attribution entry.',
  }),
});
