import type { INVARIANT_RATCHET_MODE } from './enums.ts';

/** Rollout mode for governance invariant checks (`warn` default for safe rollout, `error` ratchet). */
export type InvariantRatchetMode = (typeof INVARIANT_RATCHET_MODE)[keyof typeof INVARIANT_RATCHET_MODE];

/** Alias for `InvariantRatchetMode` used across lint rule configurations. */
export type LintMode = InvariantRatchetMode;
