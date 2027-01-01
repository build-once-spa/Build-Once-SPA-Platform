import { computePriorityScore } from '@build-once-spa/governance/tracker';
import { BACKFILL_ACTION_KIND, BACKLOG_AUDIT_SEVERITY } from './auditActionEnums.ts';
import { BACKLOG_ISSUE_STATE } from './auditIssueStateEnums.ts';
import { BACKLOG_DEFAULTS } from './backlogDefaults.ts';
import type { BackfillAction, BacklogAuditFinding, BacklogIssueInput } from './types/audit.ts';

/** Checks ProjectV2 board membership for a single issue and records missing-board findings/actions. */
export const checkBoardMembership = (
  item: BacklogIssueInput,
  requiredProjects: readonly string[],
  dryRun: boolean,
  findings: BacklogAuditFinding[],
  backfillPlan: BackfillAction[],
): void => {
  const current = new Set((item.projectIds ?? []).map((id) => id.trim()).filter(Boolean));
  for (const projectId of requiredProjects) {
    if (current.has(projectId)) continue;
    findings.push({
      code: 'MISSING_BOARD_MEMBERSHIP',
      severity: BACKLOG_AUDIT_SEVERITY.ERROR,
      repo: item.repo,
      number: item.number,
      title: item.title,
      detail: `Issue is missing from required ProjectV2 board "${projectId}".`,
      expected: projectId,
      actual: [...current].join(',') || 'none',
    });
    backfillPlan.push({
      repo: item.repo,
      number: item.number,
      action: BACKFILL_ACTION_KIND.ADD_TO_BOARD,
      dryRun,
      field: 'projectId',
      value: projectId,
      detail: `Add ${item.repo}#${item.number} to board ${projectId}.`,
    });
  }
};

/** Checks ROI, Effort Points, and computed Priority Score parity for a single issue. */
export const checkMetrics = (
  item: BacklogIssueInput,
  decimals: number,
  dryRun: boolean,
  findings: BacklogAuditFinding[],
  backfillPlan: BackfillAction[],
): void => {
  if (item.roi === undefined || !Number.isFinite(item.roi)) {
    findings.push({
      code: 'MISSING_ROI', severity: BACKLOG_AUDIT_SEVERITY.ERROR, repo: item.repo, number: item.number,
      title: item.title, detail: 'Board field "ROI" is blank or non-numeric.',
    });
  }
  if (item.effortPoints === undefined || !Number.isFinite(item.effortPoints) || item.effortPoints <= 0) {
    findings.push({
      code: 'MISSING_EFFORT_POINTS', severity: BACKLOG_AUDIT_SEVERITY.ERROR, repo: item.repo, number: item.number,
      title: item.title, detail: 'Board field "Effort Points" is blank or non-positive.',
    });
  }

  const computed = computePriorityScore(item.roi, item.effortPoints, decimals);
  if (!computed.ok || computed.score === undefined) {
    backfillPlan.push({
      repo: item.repo, number: item.number, action: BACKFILL_ACTION_KIND.FLAG_MISSING_METRICS, dryRun,
      detail: `Cannot compute Priority Score for ${item.repo}#${item.number} (${computed.ok ? 'invalid' : computed.reason}).`,
    });
    return;
  }

  const tolerance = 10 ** -(decimals + 1);
  if (item.priorityScore === undefined || !Number.isFinite(item.priorityScore)) {
    findings.push({
      code: 'MISSING_PRIORITY_SCORE', severity: BACKLOG_AUDIT_SEVERITY.ERROR, repo: item.repo, number: item.number,
      title: item.title, detail: `Board field "Priority Score" is blank; expected ${computed.score}.`,
      expected: String(computed.score), actual: 'blank',
    });
    backfillPlan.push({
      repo: item.repo, number: item.number, action: BACKFILL_ACTION_KIND.SET_PRIORITY_SCORE, dryRun,
      field: 'Priority Score', value: computed.score,
      detail: `Set Priority Score to ${computed.score} (${item.roi} / ${item.effortPoints}).`,
    });
  } else if (Math.abs(item.priorityScore - computed.score) > tolerance) {
    findings.push({
      code: 'PRIORITY_SCORE_DRIFT', severity: BACKLOG_AUDIT_SEVERITY.ERROR, repo: item.repo, number: item.number,
      title: item.title, detail: `Priority Score ${item.priorityScore} drifts from ROI / Effort Points (${computed.score}).`,
      expected: String(computed.score), actual: String(item.priorityScore),
    });
    backfillPlan.push({
      repo: item.repo, number: item.number, action: BACKFILL_ACTION_KIND.SET_PRIORITY_SCORE, dryRun,
      field: 'Priority Score', value: computed.score,
      detail: `Reconcile Priority Score from ${item.priorityScore} to ${computed.score}.`,
    });
  }
};

/** Enforces Assign-at-Work-Start (RFC-001 §10.4) on open backlog and active issues. */
export const checkAssignAtWorkStart = (
  item: BacklogIssueInput,
  activeStatuses: Set<string>,
  unstartedStatuses: Set<string>,
  dryRun: boolean,
  findings: BacklogAuditFinding[],
  backfillPlan: BackfillAction[],
): void => {
  if ((item.state ?? BACKLOG_DEFAULTS.DEFAULT_ISSUE_STATE).toUpperCase() !== BACKLOG_ISSUE_STATE.OPEN) return;

  const assignees = (item.assignees ?? []).map((a) => a.trim()).filter(Boolean);
  const statusNorm = (item.boardStatus ?? '').trim().toLowerCase();
  const labelsNorm = (item.labels ?? []).map((l) => l.trim().toLowerCase());
  const isActive = activeStatuses.has(statusNorm) || labelsNorm.some((l) => activeStatuses.has(l));
  const isUnstarted = unstartedStatuses.has(statusNorm) || labelsNorm.some((l) => unstartedStatuses.has(l));

  if (isActive && assignees.length === 0) {
    findings.push({
      code: 'ASSIGN_AT_WORK_START_VIOLATION', severity: BACKLOG_AUDIT_SEVERITY.ERROR, repo: item.repo, number: item.number,
      title: item.title,
      detail: 'Active work item has no assignee (Assign-at-Work-Start requires claiming ownership when work begins).',
      expected: 'non-empty assignees', actual: 'unassigned',
    });
    backfillPlan.push({
      repo: item.repo, number: item.number, action: BACKFILL_ACTION_KIND.FLAG_ASSIGNMENT, dryRun,
      detail: `Claim assignee for active item ${item.repo}#${item.number}.`,
    });
  } else if (!isActive && isUnstarted && assignees.length > 0) {
    findings.push({
      code: 'ASSIGN_AT_WORK_START_VIOLATION', severity: BACKLOG_AUDIT_SEVERITY.WARN, repo: item.repo, number: item.number,
      title: item.title,
      detail: `Unstarted backlog item is pre-assigned to [${assignees.join(', ')}] before work start.`,
      expected: 'unassigned', actual: assignees.join(', '),
    });
    backfillPlan.push({
      repo: item.repo, number: item.number, action: BACKFILL_ACTION_KIND.FLAG_ASSIGNMENT, dryRun,
      detail: `Review pre-assignment on unstarted item ${item.repo}#${item.number}.`,
    });
  }
};
