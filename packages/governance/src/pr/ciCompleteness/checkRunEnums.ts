/** Closed-world check-run execution statuses. */
export const CHECK_RUN_STATUS = /*#__PURE__*/ Object.freeze({
  QUEUED: 'QUEUED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
} as const);

const CHECK_RUN_STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(CHECK_RUN_STATUS));

/** Runtime type guard for `CheckRunStatus`. */
export const isCheckRunStatus = (
  value: unknown,
): value is (typeof CHECK_RUN_STATUS)[keyof typeof CHECK_RUN_STATUS] =>
  typeof value === 'string' && CHECK_RUN_STATUS_VALUES.has(value);

/** Closed-world check-run completion conclusions. */
export const CHECK_RUN_CONCLUSION = /*#__PURE__*/ Object.freeze({
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
  CANCELLED: 'CANCELLED',
  SKIPPED: 'SKIPPED',
  TIMED_OUT: 'TIMED_OUT',
  ACTION_REQUIRED: 'ACTION_REQUIRED',
  NEUTRAL: 'NEUTRAL',
} as const);

const CHECK_RUN_CONCLUSION_VALUES: ReadonlySet<string> = new Set(Object.values(CHECK_RUN_CONCLUSION));

/** Runtime type guard for `CheckRunConclusion`. */
export const isCheckRunConclusion = (
  value: unknown,
): value is (typeof CHECK_RUN_CONCLUSION)[keyof typeof CHECK_RUN_CONCLUSION] =>
  typeof value === 'string' && CHECK_RUN_CONCLUSION_VALUES.has(value);
