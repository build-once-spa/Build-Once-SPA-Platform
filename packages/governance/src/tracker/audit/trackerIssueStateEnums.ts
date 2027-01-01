/** Closed-world issue lifecycle states returned by tracker adapters. */
export const TRACKER_ISSUE_STATE = /*#__PURE__*/ Object.freeze({
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const);

/** Issue lifecycle state returned by tracker adapters. */
export type TrackerIssueState = (typeof TRACKER_ISSUE_STATE)[keyof typeof TRACKER_ISSUE_STATE];

const TRACKER_ISSUE_STATE_VALUES: ReadonlySet<string> = new Set(Object.values(TRACKER_ISSUE_STATE));

/** Runtime type guard for `TrackerIssueState`. */
export const isTrackerIssueState = (value: unknown): value is TrackerIssueState =>
  typeof value === 'string' && TRACKER_ISSUE_STATE_VALUES.has(value);
