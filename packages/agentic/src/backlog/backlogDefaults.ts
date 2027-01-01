import { BACKLOG_ISSUE_STATE } from './auditIssueStateEnums.ts';

/** Centralized default fallbacks for backlog audit and duplicate-detection workflows. */
export const BACKLOG_DEFAULTS = /*#__PURE__*/ Object.freeze({
  DEFAULT_ISSUE_STATE: BACKLOG_ISSUE_STATE.OPEN,
  DUPLICATE_SIMILARITY_THRESHOLD: 0.6,
} as const);
