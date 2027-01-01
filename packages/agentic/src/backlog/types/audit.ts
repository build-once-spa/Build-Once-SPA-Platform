import type { BackfillActionKind, BacklogAuditSeverity } from '../auditActionEnums.ts';
import type { BacklogIssueState } from '../auditIssueStateEnums.ts';

/** Normalized issue/work-item record consumed by provider-agnostic backlog audit scripts. */
export interface BacklogIssueInput {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly body: string;
  readonly state?: BacklogIssueState;
  readonly url?: string;
  readonly labels?: readonly string[];
  readonly assignees?: readonly string[];
  readonly projectIds?: readonly string[];
  readonly boardStatus?: string;
  readonly roi?: number;
  readonly effortPoints?: number;
  readonly priorityScore?: number;
  readonly provider?: string;
}

/** Policy governing backlog membership, metric completeness, and Assign-at-Work-Start checks. */
export interface BacklogAuditPolicy {
  readonly requiredProjectIds?: readonly string[];
  readonly repoProjectMap?: Readonly<Record<string, readonly string[]>>;
  readonly decimals?: number;
  readonly activeStatuses?: readonly string[];
  readonly unstartedStatuses?: readonly string[];
}

/** Machine-readable finding codes emitted by `auditBacklog`. */
export type BacklogAuditFindingCode =
  | 'MISSING_BOARD_MEMBERSHIP'
  | 'MISSING_ROI'
  | 'MISSING_EFFORT_POINTS'
  | 'MISSING_PRIORITY_SCORE'
  | 'PRIORITY_SCORE_DRIFT'
  | 'ASSIGN_AT_WORK_START_VIOLATION';

/** Single backlog compliance finding for an issue. */
export interface BacklogAuditFinding {
  readonly code: BacklogAuditFindingCode;
  readonly severity: BacklogAuditSeverity;
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly detail: string;
  readonly expected?: string;
  readonly actual?: string;
}

/** Deterministic backfill action planned (or applied) for an issue. */
export interface BackfillAction {
  readonly repo: string;
  readonly number: number;
  readonly action: BackfillActionKind;
  readonly dryRun: boolean;
  readonly detail: string;
  readonly field?: string;
  readonly value?: string | number;
}

/** Deterministic JSON report returned by `auditBacklog`. */
export interface BacklogAuditReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly itemsScanned: number;
  readonly findingCount: number;
  readonly findings: readonly BacklogAuditFinding[];
  readonly backfillPlan: readonly BackfillAction[];
}

/** Options controlling `auditBacklog`. */
export interface AuditBacklogOptions {
  readonly dryRun?: boolean;
  readonly policy?: BacklogAuditPolicy;
}

/** Per-item reconciliation outcome for `reconcileBacklogPriorityScores`. */
export interface PriorityReconcileItem {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly roi?: number;
  readonly effortPoints?: number;
  readonly currentPriorityScore?: number;
  readonly computedPriorityScore?: number;
  readonly status: 'clean' | 'drift' | 'missing-inputs';
  readonly action: 'none' | 'update' | 'skip';
}

/** Ranked item ordered by `Priority Score = ROI / Effort Points` descending. */
export interface PriorityRankEntry {
  readonly repo: string;
  readonly issueNumber: number;
  readonly score: number;
  readonly roi: number;
  readonly effortDays: number;
}

/** Deterministic JSON report returned by `reconcileBacklogPriorityScores`. */
export interface PriorityReconcileReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly itemsScanned: number;
  readonly changesDetected: number;
  readonly changesApplied: number;
  readonly items: readonly PriorityReconcileItem[];
  readonly orderedRank: readonly PriorityRankEntry[];
}

/** Options controlling `reconcileBacklogPriorityScores`. */
export interface ReconcilePriorityOptions {
  readonly dryRun?: boolean;
  readonly decimals?: number;
}
