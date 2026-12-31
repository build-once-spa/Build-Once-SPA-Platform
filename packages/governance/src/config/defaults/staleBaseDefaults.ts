/** Closed-world enforcement modes for `STALE_BASE_BRANCH`. */
export const STALE_BASE_MODE = /*#__PURE__*/ Object.freeze({
  WARN: 'warn',
  ERROR: 'error',
} as const);

const STALE_BASE_MODE_VALUES: ReadonlySet<string> = new Set(Object.values(STALE_BASE_MODE));

/** Runtime type guard for `StaleBaseMode`. */
export const isStaleBaseMode = (value: unknown): value is (typeof STALE_BASE_MODE)[keyof typeof STALE_BASE_MODE] =>
  typeof value === 'string' && STALE_BASE_MODE_VALUES.has(value);

/** Canonical finding code emitted by the stale-base-branch gate. */
export const STALE_BASE_FINDING_CODE = 'STALE_BASE_BRANCH' as const;

/** Default git ref names probed by `probeLocalBaseFreshness` and `check-stale-base`. */
export const STALE_BASE_DEFAULT_REFS = /*#__PURE__*/ Object.freeze({
  BASE: 'origin/main',
  HEAD: 'HEAD',
} as const);
