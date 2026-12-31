import type { InvariantRatchetMode } from './types.ts';

/** Frozen runtime enum-object for governance invariant rollout/ratchet modes. */
export const INVARIANT_RATCHET_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

/** Canonical alias for `INVARIANT_RATCHET_MODE` used across lint rule configurations. */
export const LINT_MODE = INVARIANT_RATCHET_MODE;

/** Runtime type guard validating whether an unknown value is a canonical `InvariantRatchetMode`. */
export const isInvariantRatchetMode = (value: unknown): value is InvariantRatchetMode =>
  typeof value === 'string' &&
  (value === INVARIANT_RATCHET_MODE.OFF ||
    value === INVARIANT_RATCHET_MODE.WARN ||
    value === INVARIANT_RATCHET_MODE.ERROR);
