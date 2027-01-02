import {
  checkAssignAtWorkStart,
  checkBoardMembership,
  checkMetrics,
} from './auditBacklogChecks.ts';
import type {
  AuditBacklogOptions,
  BackfillAction,
  BacklogAuditFinding,
  BacklogAuditPolicy,
  BacklogAuditReport,
  BacklogIssueInput,
} from './types/audit.ts';

const DEFAULT_ACTIVE_STATUSES = [
  'in progress',
  'in review',
  'delivery:in-progress',
  'delivery:in-review',
];
const DEFAULT_UNSTARTED_STATUSES = ['backlog', 'todo', 'ready', 'delivery:backlog'];

const normalizeList = (values: readonly string[] | undefined, fallback: readonly string[]): Set<string> =>
  new Set((values ?? fallback).map((v) => v.trim().toLowerCase()).filter(Boolean));

const resolveRequiredProjects = (repo: string, policy: BacklogAuditPolicy): readonly string[] => {
  const mapped = policy.repoProjectMap?.[repo];
  return mapped ?? policy.requiredProjectIds ?? [];
};

/** Audits backlog items for missing board membership, blank/drifted metrics, and Assign-at-Work-Start violations. */
export const auditBacklog = (
  items: readonly BacklogIssueInput[],
  options: AuditBacklogOptions = {},
): BacklogAuditReport => {
  const dryRun = options.dryRun ?? true;
  const policy = options.policy ?? {};
  const decimals = policy.decimals ?? 2;
  const activeStatuses = normalizeList(policy.activeStatuses, DEFAULT_ACTIVE_STATUSES);
  const unstartedStatuses = normalizeList(policy.unstartedStatuses, DEFAULT_UNSTARTED_STATUSES);

  const findings: BacklogAuditFinding[] = [];
  const backfillPlan: BackfillAction[] = [];

  const sortedItems = [...items].sort((a, b) => a.repo.localeCompare(b.repo) || a.number - b.number);
  for (const item of sortedItems) {
    checkBoardMembership(item, resolveRequiredProjects(item.repo, policy), dryRun, findings, backfillPlan);
    checkMetrics(item, decimals, dryRun, findings, backfillPlan);
    checkAssignAtWorkStart(item, activeStatuses, unstartedStatuses, dryRun, findings, backfillPlan);
  }

  return {
    schemaVersion: '1.0',
    ok: findings.length === 0,
    dryRun,
    itemsScanned: sortedItems.length,
    findingCount: findings.length,
    findings,
    backfillPlan,
  };
};
