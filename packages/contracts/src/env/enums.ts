import type { EnvTier } from './types.ts';

/** Frozen runtime enum-object for deployment and execution environment tiers. */
export const ENV_TIER = /*#__PURE__*/ Object.freeze({
  DEVELOPMENT: 'development',
  STAGING: 'staging',
  PRODUCTION: 'production',
  TEST: 'test',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `EnvTier`. */
export const isEnvTier = (value: unknown): value is EnvTier =>
  typeof value === 'string' &&
  (value === ENV_TIER.DEVELOPMENT ||
    value === ENV_TIER.STAGING ||
    value === ENV_TIER.PRODUCTION ||
    value === ENV_TIER.TEST);
