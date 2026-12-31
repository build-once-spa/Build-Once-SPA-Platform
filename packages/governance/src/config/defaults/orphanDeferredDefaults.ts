/** Closed-world enforcement modes for `ORPHAN_DEFERRED_MODULE` AST/graph guard. */
export const ORPHAN_DEFERRED_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

const ORPHAN_DEFERRED_MODE_VALUES: ReadonlySet<string> = new Set(Object.values(ORPHAN_DEFERRED_MODE));

/** Runtime type guard for `OrphanDeferredMode`. */
export const isOrphanDeferredMode = (value: unknown): value is (typeof ORPHAN_DEFERRED_MODE)[keyof typeof ORPHAN_DEFERRED_MODE] =>
  typeof value === 'string' && ORPHAN_DEFERRED_MODE_VALUES.has(value);

/** Canonical rule identifier emitted by `checkOrphanDeferredModules`. */
export const ORPHAN_DEFERRED_RULE_ID = 'ORPHAN_DEFERRED_MODULE' as const;

/** Frozen default directory names and subpath prefixes for `ORPHAN_DEFERRED_MODULE`. */
export const ORPHAN_DEFERRED_DEFAULTS = /*#__PURE__*/ Object.freeze({
  deferredDirNames: Object.freeze(['deferred'] as const),
  deferredSubpathPrefixes: Object.freeze(['#deferred/'] as const),
} as const);
