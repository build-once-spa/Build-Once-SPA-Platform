export { auditBacklog } from './auditBacklog.ts';
export {
  BACKFILL_ACTION_KIND,
  BACKLOG_AUDIT_SEVERITY,
  isBackfillActionKind,
  isBacklogAuditSeverity,
  type BackfillActionKind,
  type BacklogAuditSeverity,
} from './auditActionEnums.ts';
export {
  BACKLOG_ISSUE_STATE,
  isBacklogIssueState,
  type BacklogIssueState,
} from './auditIssueStateEnums.ts';
export { BACKLOG_DEFAULTS } from './backlogDefaults.ts';
export {
  detectBacklogDrift,
  detectCrossRepoDuplicates,
  detectTitleBodyMismatches,
} from './detectDrift.ts';
export type {
  BacklogDriftReport,
  CrossRepoDuplicateGroup,
  DetectDriftOptions,
  DuplicateIssueRef,
  TitleBodyMismatchFinding,
} from './types/drift.ts';
export { reconcileBacklogPriorityScores } from './reconcilePriority.ts';
export type {
  AuditBacklogOptions,
  BackfillAction,
  BacklogAuditFinding,
  BacklogAuditFindingCode,
  BacklogAuditPolicy,
  BacklogAuditReport,
  BacklogIssueInput,
  PriorityRankEntry,
  PriorityReconcileItem,
  PriorityReconcileReport,
  ReconcilePriorityOptions,
} from './types/audit.ts';
