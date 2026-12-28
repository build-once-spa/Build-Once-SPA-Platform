/** Canonical RFC rule identifier for granular subpath imports and import hygiene (`#451`). */
export const GRANULAR_RULE_ID = 'RFC-001-GRANULAR-SUBPATH-IMPORTS';

/** Canonical RFC rule identifier banning internal-only `index.ts` barrels (`#453`). */
export const NO_INTERNAL_BARRELS_RULE_ID = 'RFC-001-NO-INTERNAL-BARRELS';

/** Sub-rule tags emitted in granular import diagnostics. */
export const GRANULAR_CHECK_TAGS = Object.freeze({
  PREFER_SUBPATH: 'prefer-subpath-import',
  NO_NAMESPACE_IMPORT: 'no-namespace-import',
  NO_WILDCARD_REEXPORT: 'no-wildcard-reexport',
  STRICT_TYPE_ONLY_IMPORTS: 'strict-type-only-imports',
  NO_SELF_BARREL_IMPORT: 'no-self-barrel-import',
  NO_UNDECLARED_BARREL_FILE: 'no-undeclared-barrel-file',
  NO_INTERNAL_BARREL_IMPORT: 'no-internal-barrel-import',
  NO_ALIAS_BARREL_IMPORT: 'no-alias-barrel-import',
} as const);
