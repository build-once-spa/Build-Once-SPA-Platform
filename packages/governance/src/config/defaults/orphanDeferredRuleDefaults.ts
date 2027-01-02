/** Canonical AST rule key registered in `AST_VIOLATION_RULES` and `DETERMINISTIC_VALIDATORS_INVENTORY`. */
export const ORPHAN_DEFERRED_AST_RULE_KEY = 'orphan-deferred-module' as const;

/** Generic parent directory segments that indicate a non-domain `deferred/` bucket. */
export const ORPHAN_DEFERRED_GENERIC_PARENTS = /*#__PURE__*/ Object.freeze([
  '',
  'src',
  'lib',
  'app',
] as const);
