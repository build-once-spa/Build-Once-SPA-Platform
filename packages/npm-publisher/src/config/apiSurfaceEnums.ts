import { createEnumGuard } from './enumGuard.ts';

/** Frozen runtime enum-object for API surface extraction, diffing, and SemVer gate error codes. */
export const API_SURFACE_ERROR_CODE = /*#__PURE__*/ Object.freeze({
  INVALID_DTS_INPUT: 'INVALID_DTS_INPUT',
  INVALID_SEMVER_VERSION: 'INVALID_SEMVER_VERSION',
  SEMVER_COMPLIANCE_FAILED: 'SEMVER_COMPLIANCE_FAILED',
} as const);

/** Typed error codes emitted by API surface extraction, diffing, and SemVer gates. */
export type ApiSurfaceErrorCode =
  (typeof API_SURFACE_ERROR_CODE)[keyof typeof API_SURFACE_ERROR_CODE];

/** Runtime type guard validating whether an unknown value is an `ApiSurfaceErrorCode`. */
export const isApiSurfaceErrorCode: (value: unknown) => value is ApiSurfaceErrorCode =
  createEnumGuard(API_SURFACE_ERROR_CODE);
