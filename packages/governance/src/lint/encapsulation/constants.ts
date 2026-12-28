/** Canonical RFC rule identifiers emitted by encapsulation and depth checks. */
export const ENCAPSULATION_RULE_IDS = Object.freeze({
  UPWARD_IMPORT_DEPTH: 'RFC-001-UPWARD-IMPORT-DEPTH',
  MODULE_EXPORT_CEILING: 'RFC-001-MODULE-EXPORT-CEILING',
  NO_UNUSED_IMPORTS: 'RFC-001-NO-UNUSED-IMPORTS',
  NO_UNUSED_EXPORTS: 'RFC-001-NO-UNUSED-EXPORTS',
} as const);

/** Enforcement modes supported across encapsulation guardrails. */
export const ENCAPSULATION_MODES = Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

/** Target file selection scopes for encapsulation guardrails. */
export const ENCAPSULATION_SCOPES = Object.freeze({
  NEW_FILES: 'new-files',
  ALL: 'all',
} as const);

/** Shared numeric and git baseline defaults for encapsulation guardrails. */
export const ENCAPSULATION_DEFAULTS = Object.freeze({
  BASE_REF: 'origin/main',
  MAX_UPWARD_DEPTH: 2,
  MAX_VALUE_EXPORTS: 4,
} as const);
