/** Closed-world issue lifecycle states evaluated by backlog audit checks. */
export const BACKLOG_ISSUE_STATE = /*#__PURE__*/ Object.freeze({
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const);

/** Closed-world issue lifecycle state evaluated by backlog audit checks. */
export type BacklogIssueState = (typeof BACKLOG_ISSUE_STATE)[keyof typeof BACKLOG_ISSUE_STATE];

const BACKLOG_ISSUE_STATE_VALUES: ReadonlySet<string> = new Set(Object.values(BACKLOG_ISSUE_STATE));

/** Runtime type guard for `BacklogIssueState`. */
export const isBacklogIssueState = (value: unknown): value is BacklogIssueState =>
  typeof value === 'string' && BACKLOG_ISSUE_STATE_VALUES.has(value);
