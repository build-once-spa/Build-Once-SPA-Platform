import {
  isIssueState,
  ISSUE_STATE,
  type IssueState,
} from '@build-once-spa/contracts/governance';

/** Closed-world issue lifecycle states returned by tracker adapters. */
export const TRACKER_ISSUE_STATE = ISSUE_STATE;

/** Issue lifecycle state returned by tracker adapters. */
export type TrackerIssueState = IssueState;

/** Runtime type guard for `TrackerIssueState`. */
export const isTrackerIssueState = isIssueState;
