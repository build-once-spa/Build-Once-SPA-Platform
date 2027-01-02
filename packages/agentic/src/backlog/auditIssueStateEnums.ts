import {
  isIssueState,
  ISSUE_STATE,
  type IssueState,
} from '@build-once-spa/contracts/governance';

/** Closed-world issue lifecycle states evaluated by backlog audit checks. */
export const BACKLOG_ISSUE_STATE = ISSUE_STATE;

/** Closed-world issue lifecycle state evaluated by backlog audit checks. */
export type BacklogIssueState = IssueState;

/** Runtime type guard for `BacklogIssueState`. */
export const isBacklogIssueState = isIssueState;
