/** Closed-world severity levels emitted by backlog audit findings. */
export const BACKLOG_AUDIT_SEVERITY = /*#__PURE__*/ Object.freeze({
  ERROR: 'error',
  WARN: 'warn',
} as const);

/** Severity level emitted by backlog audit findings. */
export type BacklogAuditSeverity = (typeof BACKLOG_AUDIT_SEVERITY)[keyof typeof BACKLOG_AUDIT_SEVERITY];

const BACKLOG_AUDIT_SEVERITY_VALUES: ReadonlySet<string> = new Set(Object.values(BACKLOG_AUDIT_SEVERITY));

/** Runtime type guard for `BacklogAuditSeverity`. */
export const isBacklogAuditSeverity = (value: unknown): value is BacklogAuditSeverity =>
  typeof value === 'string' && BACKLOG_AUDIT_SEVERITY_VALUES.has(value);

/** Closed-world deterministic backfill action kinds planned by `auditBacklog`. */
export const BACKFILL_ACTION_KIND = /*#__PURE__*/ Object.freeze({
  ADD_TO_BOARD: 'add-to-board',
  SET_PRIORITY_SCORE: 'set-priority-score',
  FLAG_MISSING_METRICS: 'flag-missing-metrics',
  FLAG_ASSIGNMENT: 'flag-assignment',
} as const);

/** Deterministic backfill action kind planned by `auditBacklog`. */
export type BackfillActionKind = (typeof BACKFILL_ACTION_KIND)[keyof typeof BACKFILL_ACTION_KIND];

const BACKFILL_ACTION_KIND_VALUES: ReadonlySet<string> = new Set(Object.values(BACKFILL_ACTION_KIND));

/** Runtime type guard for `BackfillActionKind`. */
export const isBackfillActionKind = (value: unknown): value is BackfillActionKind =>
  typeof value === 'string' && BACKFILL_ACTION_KIND_VALUES.has(value);
