import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from '#pr/ciCompleteness/checkRunEnums.ts';
import type { CheckRunConclusion, CheckRunStatus } from '#pr/ciCompleteness/types.ts';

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

/** Closed-world GitHub GraphQL `StatusContext` state values. */
export const CI_CHECK_STATE = /*#__PURE__*/ Object.freeze({
  PENDING: 'PENDING',
  EXPECTED: 'EXPECTED',
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
  ERROR: 'ERROR',
} as const);

/** Closed-world GitHub GraphQL `StatusContext` state union. */
export type CiCheckState = (typeof CI_CHECK_STATE)[keyof typeof CI_CHECK_STATE];

const CI_CHECK_STATE_VALUES: ReadonlySet<string> = new Set(Object.values(CI_CHECK_STATE));

/** Runtime type guard for `CiCheckState`. */
export const isCiCheckState = (value: unknown): value is CiCheckState =>
  typeof value === 'string' && CI_CHECK_STATE_VALUES.has(value);

/** Closed-world normalized CI conclusions mapped from external status contexts. */
export const CI_CONCLUSION = /*#__PURE__*/ Object.freeze({
  SUCCESS: CHECK_RUN_CONCLUSION.SUCCESS,
  FAILURE: CHECK_RUN_CONCLUSION.FAILURE,
} as const);

/** Coupled registry mapping every `CiCheckState` to normalized `CheckRunStatus` and `CheckRunConclusion`. */
export const CI_CHECK_STATE_REGISTRY: Readonly<
  Record<CiCheckState, { readonly status: CheckRunStatus; readonly conclusion: CheckRunConclusion | null }>
> = /*#__PURE__*/ Object.freeze({
  [CI_CHECK_STATE.PENDING]: Object.freeze({ status: CHECK_RUN_STATUS.IN_PROGRESS, conclusion: null }),
  [CI_CHECK_STATE.EXPECTED]: Object.freeze({ status: CHECK_RUN_STATUS.IN_PROGRESS, conclusion: null }),
  [CI_CHECK_STATE.SUCCESS]: Object.freeze({ status: CHECK_RUN_STATUS.COMPLETED, conclusion: CI_CONCLUSION.SUCCESS }),
  [CI_CHECK_STATE.FAILURE]: Object.freeze({ status: CHECK_RUN_STATUS.COMPLETED, conclusion: CI_CONCLUSION.FAILURE }),
  [CI_CHECK_STATE.ERROR]: Object.freeze({ status: CHECK_RUN_STATUS.COMPLETED, conclusion: CI_CONCLUSION.FAILURE }),
});
