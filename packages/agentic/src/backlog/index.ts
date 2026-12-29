export { auditBacklog } from './auditBacklog.ts';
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
