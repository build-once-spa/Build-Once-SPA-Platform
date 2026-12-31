import type { TelemetrySeverity } from './types.ts';

/** Frozen runtime enum-object for standardized telemetry severity classifications. */
export const TELEMETRY_SEVERITY = /*#__PURE__*/ Object.freeze({
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  FATAL: 'fatal',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `TelemetrySeverity`. */
export const isTelemetrySeverity = (value: unknown): value is TelemetrySeverity =>
  typeof value === 'string' &&
  (value === TELEMETRY_SEVERITY.DEBUG ||
    value === TELEMETRY_SEVERITY.INFO ||
    value === TELEMETRY_SEVERITY.WARN ||
    value === TELEMETRY_SEVERITY.ERROR ||
    value === TELEMETRY_SEVERITY.FATAL);
