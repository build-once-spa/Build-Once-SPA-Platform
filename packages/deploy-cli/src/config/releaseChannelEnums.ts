import { createEnumGuard } from '@build-once-spa/contracts/enums';
import type { BuiltInReleaseChannel, ReleaseChannelErrorCode } from './types.ts';

/** Frozen runtime enum-object for built-in release channel names. */
export const BUILT_IN_RELEASE_CHANNEL = /*#__PURE__*/ Object.freeze({
  DEV: 'dev',
  CANARY: 'canary',
  STAGING: 'staging',
  PROD: 'prod',
} as const);

/** Runtime type guard validating whether an unknown value is a `BuiltInReleaseChannel`. */
export const isBuiltInReleaseChannel: (value: unknown) => value is BuiltInReleaseChannel =
  createEnumGuard(BUILT_IN_RELEASE_CHANNEL);

/** Frozen runtime enum-object for release-channel validation and merge error codes. */
export const RELEASE_CHANNEL_ERROR_CODE = /*#__PURE__*/ Object.freeze({
  INVALID_SCHEMA: 'INVALID_SCHEMA',
  UNKNOWN_KEY: 'UNKNOWN_KEY',
  INVALID_CHANNEL: 'INVALID_CHANNEL',
  INVALID_ENV: 'INVALID_ENV',
  SECRET_LEAK: 'SECRET_LEAK',
  LOCKFILE_ERROR: 'LOCKFILE_ERROR',
} as const);

/** Runtime type guard validating whether an unknown value is a `ReleaseChannelErrorCode`. */
export const isReleaseChannelErrorCode: (value: unknown) => value is ReleaseChannelErrorCode =
  createEnumGuard(RELEASE_CHANNEL_ERROR_CODE);
