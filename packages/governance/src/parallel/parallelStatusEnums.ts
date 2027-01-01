/** Closed-world terminal states for parallel task execution. */
export const PARALLEL_TASK_STATUS = /*#__PURE__*/ Object.freeze({
  PASS: 'pass',
  FAIL: 'fail',
  CANCELLED: 'cancelled',
} as const);

/** Terminal status of a single parallel task execution. */
export type ParallelTaskStatus = (typeof PARALLEL_TASK_STATUS)[keyof typeof PARALLEL_TASK_STATUS];

const PARALLEL_TASK_STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(PARALLEL_TASK_STATUS));

/** Runtime type guard for `ParallelTaskStatus`. */
export const isParallelTaskStatus = (value: unknown): value is ParallelTaskStatus =>
  typeof value === 'string' && PARALLEL_TASK_STATUS_VALUES.has(value);
