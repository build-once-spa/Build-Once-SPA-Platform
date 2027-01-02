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

/** Descriptor metadata for an `ApiSurfaceErrorCode` entry. */
export interface ApiSurfaceErrorDescriptor {
  readonly code: ApiSurfaceErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `ApiSurfaceErrorCode`. */
export const API_SURFACE_ERROR_REGISTRY: Readonly<
  Record<ApiSurfaceErrorCode, ApiSurfaceErrorDescriptor>
> = Object.freeze({
  INVALID_DTS_INPUT: Object.freeze({
    code: 'INVALID_DTS_INPUT',
    message: 'TypeScript declaration (.d.ts) input is invalid.',
  }),
  INVALID_SEMVER_VERSION: Object.freeze({
    code: 'INVALID_SEMVER_VERSION',
    message: 'Semantic version string is invalid.',
  }),
  SEMVER_COMPLIANCE_FAILED: Object.freeze({
    code: 'SEMVER_COMPLIANCE_FAILED',
    message: 'API surface diff failed SemVer compliance rules.',
  }),
});

/** Frozen runtime enum-object for SemVer bump levels classified from API surface diffs. */
export const SEMVER_BUMP = /*#__PURE__*/ Object.freeze({
  MAJOR: 'major',
  MINOR: 'minor',
  PATCH: 'patch',
  NONE: 'none',
} as const);

/** Frozen runtime enum-object for declaration export kinds extracted from `.d.ts` entrypoints. */
export const API_EXPORT_KIND = /*#__PURE__*/ Object.freeze({
  FUNCTION: 'function',
  CLASS: 'class',
  INTERFACE: 'interface',
  TYPE: 'type',
  CONST: 'const',
  ENUM: 'enum',
} as const);

/** Frozen runtime enum-object for granular API surface change classifications. */
export const API_CHANGE_KIND = /*#__PURE__*/ Object.freeze({
  REMOVED_EXPORT: 'removed-export',
  ADDED_EXPORT: 'added-export',
  KIND_CHANGED: 'kind-changed',
  MEMBER_REMOVED: 'member-removed',
  MEMBER_ADDED: 'member-added',
  MEMBER_TYPE_CHANGED: 'member-type-changed',
  PARAMETER_ADDED_REQUIRED: 'parameter-added-required',
  PARAMETER_ADDED_OPTIONAL: 'parameter-added-optional',
  PARAMETER_REMOVED: 'parameter-removed',
  PARAMETER_TYPE_CHANGED: 'parameter-type-changed',
  RETURN_TYPE_CHANGED: 'return-type-changed',
  READONLY_CHANGED: 'readonly-changed',
  TYPE_CHANGED: 'type-changed',
} as const);
