import { createEnumGuard } from './enumGuard.ts';

/** Frozen runtime enum-object for provenance resolution strategies. */
export const PROVENANCE_MODE = /*#__PURE__*/ Object.freeze({
  AUTO: 'auto',
  ALWAYS: 'always',
  NEVER: 'never',
} as const);

/** Provenance resolution strategy: `'auto'` enables for public npmjs OIDC CI, `'always'` forces on, `'never'` forces off. */
export type ProvenanceMode = (typeof PROVENANCE_MODE)[keyof typeof PROVENANCE_MODE];

/** Runtime type guard validating whether an unknown value is a `ProvenanceMode`. */
export const isProvenanceMode: (value: unknown) => value is ProvenanceMode =
  createEnumGuard(PROVENANCE_MODE);

/** Frozen runtime enum-object for npm package registry access levels. */
export const REGISTRY_ACCESS = /*#__PURE__*/ Object.freeze({
  PUBLIC: 'public',
  RESTRICTED: 'restricted',
} as const);

/** Registry access policy for published packages. */
export type RegistryAccess = (typeof REGISTRY_ACCESS)[keyof typeof REGISTRY_ACCESS];

/** Runtime type guard validating whether an unknown value is a `RegistryAccess`. */
export const isRegistryAccess: (value: unknown) => value is RegistryAccess =
  createEnumGuard(REGISTRY_ACCESS);
