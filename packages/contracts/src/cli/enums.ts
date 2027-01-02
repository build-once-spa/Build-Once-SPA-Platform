import { createEnumGuard } from '../enums/index.ts';
import type { CliOutputFormat, CliResponseType, StdioMode } from './types.ts';

/** Frozen runtime enum-object for canonical CLI response envelope status types. */
export const CLI_RESPONSE_TYPE = /*#__PURE__*/ Object.freeze({
  OK: 'OK',
  USAGE_ERROR: 'USAGE_ERROR',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `CliResponseType`. */
export const isCliResponseType: (value: unknown) => value is CliResponseType = createEnumGuard(CLI_RESPONSE_TYPE);

/** Frozen runtime enum-object for CLI output format discriminants. */
export const CLI_OUTPUT_FORMAT = /*#__PURE__*/ Object.freeze({
  JSON: 'json',
  MARKDOWN: 'markdown',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `CliOutputFormat`. */
export const isCliOutputFormat: (value: unknown) => value is CliOutputFormat = createEnumGuard(CLI_OUTPUT_FORMAT);

/** Frozen runtime enum-object for child-process stdio stream modes. */
export const STDIO_MODE = /*#__PURE__*/ Object.freeze({
  PIPE: 'pipe',
  IGNORE: 'ignore',
  INHERIT: 'inherit',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `StdioMode`. */
export const isStdioMode: (value: unknown) => value is StdioMode = createEnumGuard(STDIO_MODE);

/** Default fallback error message emitted by CLI entrypoints when an error envelope omits `body.message`. */
export const DEFAULT_CLI_ERROR_MESSAGE = 'Command failed.';
