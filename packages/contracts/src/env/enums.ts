import { createEnumGuard } from '../enums/index.ts';
import type { EnvTier, OverlaySource } from './types.ts';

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

/** Frozen runtime enum-object for overlay precedence layer sources (`base` / `channel` / `env`). */
export const OVERLAY_SOURCE = /*#__PURE__*/ Object.freeze({
  BASE: 'base',
  CHANNEL: 'channel',
  ENV: 'env',
} as const);

/** Runtime type guard validating whether an unknown value is an `OverlaySource`. */
export const isOverlaySource: (value: unknown) => value is OverlaySource =
  createEnumGuard(OVERLAY_SOURCE);

/** Default release path prefix shared across CDN/host deployment contracts. */
export const DEFAULT_RELEASE_PREFIX = 'releases';
