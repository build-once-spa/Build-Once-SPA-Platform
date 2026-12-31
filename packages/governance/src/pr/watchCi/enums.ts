/** Closed-world terminal and intermediate verdicts for `watch-ci`. */
export const WATCH_CI_VERDICT = /*#__PURE__*/ Object.freeze({
  ALL_GREEN: 'ALL_GREEN',
  FAILED: 'FAILED',
  CONFLICTING: 'CONFLICTING',
  TIMED_OUT: 'TIMED_OUT',
  NO_OPEN_PRS: 'NO_OPEN_PRS',
} as const);

const WATCH_CI_VERDICT_VALUES: ReadonlySet<string> = new Set(Object.values(WATCH_CI_VERDICT));

/** Runtime type guard for `WatchCiVerdict`. */
export const isWatchCiVerdict = (
  value: unknown,
): value is (typeof WATCH_CI_VERDICT)[keyof typeof WATCH_CI_VERDICT] =>
  typeof value === 'string' && WATCH_CI_VERDICT_VALUES.has(value);

/** Closed-world GitHub GraphQL pull request mergeability states. */
export const PR_MERGEABLE_STATE = /*#__PURE__*/ Object.freeze({
  MERGEABLE: 'MERGEABLE',
  CONFLICTING: 'CONFLICTING',
  UNKNOWN: 'UNKNOWN',
} as const);

const PR_MERGEABLE_STATE_VALUES: ReadonlySet<string> = new Set(Object.values(PR_MERGEABLE_STATE));

/** Runtime type guard for `PrMergeableState`. */
export const isPrMergeableState = (
  value: unknown,
): value is (typeof PR_MERGEABLE_STATE)[keyof typeof PR_MERGEABLE_STATE] =>
  typeof value === 'string' && PR_MERGEABLE_STATE_VALUES.has(value);
