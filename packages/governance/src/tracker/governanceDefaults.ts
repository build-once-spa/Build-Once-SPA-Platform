/** Shared fallback literals and default severity mode across governance checks. */
export const GOVERNANCE_DEFAULTS = Object.freeze({
  defaultMode: 'warn',
  unknownValue: 'unknown',
} as const);
