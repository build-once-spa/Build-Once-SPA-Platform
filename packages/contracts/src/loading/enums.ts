import type { LoadTier } from './types.ts';

/** Frozen runtime enum-object for SPA bundle/chunk loading priority tiers. */
export const LOAD_TIER = /*#__PURE__*/ Object.freeze({
  CRITICAL: 'critical',
  EAGER: 'eager',
  LAZY: 'lazy',
  DEFERRED: 'deferred',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `LoadTier`. */
export const isLoadTier = (value: unknown): value is LoadTier =>
  typeof value === 'string' &&
  (value === LOAD_TIER.CRITICAL ||
    value === LOAD_TIER.EAGER ||
    value === LOAD_TIER.LAZY ||
    value === LOAD_TIER.DEFERRED);
