import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { resolveCurrentDeliveryState } from '../delivery/deliveryFsm.ts';
import type { DriftAnomaly, DriftAuditReport, IssueTrackerAdapter } from '../types/tracker.ts';
import {
  auditMergedPrForDrift,
  buildRepeatedExemptionAnomaly,
  formatDriftAuditMarkdown,
  type ExemptionUse,
} from './auditTicketDriftFormat.ts';

export { formatDriftAuditMarkdown };

const parseOwnerRepo = (slug: string): { owner: string; repo: string } | null => {
  const parts = slug.trim().split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { owner: parts[0], repo: parts[1] };
};

/** Scans repositories for unlinked merged PRs, unjustified/repeated exemptions, stale open tickets, and completed-but-open Epics. */
export const auditTicketDrift = async (
  adapter: IssueTrackerAdapter,
  repoSlugs: readonly string[],
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'] = DEFAULT_PR_POLICY.ticketPolicy,
  driftPolicy: ResolvedGovernanceConfig['ticketSync']['driftAudit'] = DEFAULT_TICKET_SYNC_POLICY.driftAudit,
  nowMs = Date.now(),
): Promise<DriftAuditReport> => {
  const ignored = new Set(driftPolicy.ignoreRepos.map((r) => r.toLowerCase()));
  const ignoreLabels = new Set(driftPolicy.ignoreLabels.map((l) => l.toLowerCase()));
  const exemptActors = new Set(ticketPolicy.exemptActors.map((a) => a.toLowerCase()));
  const sinceIso = new Date(nowMs - driftPolicy.lookbackDays * 86_400_000).toISOString();
  const maxStaleMs = driftPolicy.maxOpenHoursAfterMerge * 3_600_000;

  const reposAudited: string[] = [];
  const anomalies: DriftAnomaly[] = [];

  for (const slug of repoSlugs) {
    if (ignored.has(slug.toLowerCase())) continue;

    const parsed = parseOwnerRepo(slug);
    if (!parsed) continue;

    reposAudited.push(slug);
    const mergedPrs = await adapter.listRecentMergedPrs(parsed.owner, parsed.repo, sinceIso);
    const exemptions: ExemptionUse[] = [];

    for (const pr of mergedPrs) {
      if (pr.labels.some((l) => ignoreLabels.has(l.toLowerCase()))) continue;
      if (exemptActors.has(pr.author.toLowerCase())) continue;

      const anomaly = auditMergedPrForDrift(slug, pr, ticketPolicy, exemptions);
      if (anomaly !== null) anomalies.push(anomaly);
    }

    const repeated = buildRepeatedExemptionAnomaly(slug, exemptions, driftPolicy);
    if (repeated !== null) anomalies.push(repeated);

    const openIssues = await adapter.listOpenIssues(parsed.owner, parsed.repo);

    for (const issue of openIssues) {
      if (issue.subIssueCount > 0 && issue.closedSubIssueCount >= issue.subIssueCount) {
        anomalies.push({
          kind: 'OPEN_EPIC_ALL_SUBISSUES_CLOSED',
          repo: slug,
          number: issue.ref.number,
          title: issue.title,
          url: issue.url,
          detail: `Epic remains open even though ${issue.closedSubIssueCount}/${issue.subIssueCount} sub-issues are closed.`,
        });
      } else if (
        issue.subIssueCount > 0 &&
        issue.closedSubIssueCount > 0 &&
        !resolveCurrentDeliveryState(issue.labels)
      ) {
        anomalies.push({
          kind: 'EPIC_STATUS_MISMATCH',
          repo: slug,
          number: issue.ref.number,
          title: issue.title,
          url: issue.url,
          detail: `Epic has ${issue.closedSubIssueCount}/${issue.subIssueCount} closed sub-issues but lacks an active delivery:* label (expected delivery:in-progress).`,
        });
      }

      if (issue.mergedLinkedPrAt && nowMs - Date.parse(issue.mergedLinkedPrAt) > maxStaleMs) {
        anomalies.push({
          kind: 'OPEN_ISSUE_WITH_MERGED_PR',
          repo: slug,
          number: issue.ref.number,
          title: issue.title,
          url: issue.url,
          detail: `Issue remains open > ${driftPolicy.maxOpenHoursAfterMerge}h after linked PR merged.`,
        });
      }
    }
  }

  return {
    ok: anomalies.length === 0,
    reposAudited,
    lookbackDays: driftPolicy.lookbackDays,
    anomalies,
  };
};
