import type { LogLevel } from './types.ts';

/** Frozen runtime enum-object for structured log severity levels. */
export const LOG_LEVEL = /*#__PURE__*/ Object.freeze({
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `LogLevel`. */
export const isLogLevel = (value: unknown): value is LogLevel =>
  typeof value === 'string' &&
  (value === LOG_LEVEL.DEBUG ||
    value === LOG_LEVEL.INFO ||
    value === LOG_LEVEL.WARN ||
    value === LOG_LEVEL.ERROR);
