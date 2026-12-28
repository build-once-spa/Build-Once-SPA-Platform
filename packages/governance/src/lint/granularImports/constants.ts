/** Canonical RFC rule identifier for granular subpath imports and import hygiene (`#451`). */
export const GRANULAR_RULE_ID = 'RFC-001-GRANULAR-SUBPATH-IMPORTS';

/** Sub-rule tags emitted in granular import diagnostics. */
export const GRANULAR_CHECK_TAGS = Object.freeze({
  PREFER_SUBPATH: 'prefer-subpath-import',
  NO_NAMESPACE_IMPORT: 'no-namespace-import',
  NO_WILDCARD_REEXPORT: 'no-wildcard-reexport',
  STRICT_TYPE_ONLY_IMPORTS: 'strict-type-only-imports',
  NO_SELF_BARREL_IMPORT: 'no-self-barrel-import',
} as const);
