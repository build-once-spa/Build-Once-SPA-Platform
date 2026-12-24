import { DEFAULT_PR_POLICY, DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { collectExemptionEvidence, extractClosingTicketRefs } from '../pr/ticketPolicy.ts';
import { resolveCurrentDeliveryState } from './deliveryFsm.ts';
import type { DriftAnomaly, DriftAuditReport, IssueTrackerAdapter, PullRequestRecord } from './types.ts';

function parseOwnerRepo(slug: string): { owner: string; repo: string } | null {
  const parts = slug.trim().split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return { owner: parts[0], repo: parts[1] };
}

interface ExemptionUse {
  readonly record: PullRequestRecord;
  readonly labels: readonly string[];
}

function auditMergedPr(
  slug: string,
  pr: PullRequestRecord,
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'],
  exemptions: ExemptionUse[],
): DriftAnomaly | null {
  const refs = [
    ...pr.linkedIssueRefs,
    ...extractClosingTicketRefs(pr.body, ticketPolicy.closingKeywords, ticketPolicy.allowCrossRepo),
  ];
  const exemptionLabels = pr.labels.filter((label) =>
    ticketPolicy.exemptLabels.some((exempt) => exempt.toLowerCase() === label.toLowerCase()),
  );
  if (exemptionLabels.length > 0) exemptions.push({ record: pr, labels: exemptionLabels });

  if (refs.length > 0) return null;

  if (exemptionLabels.length === 0) {
    return {
      kind: 'UNLINKED_MERGED_PR',
      repo: slug,
      number: pr.ref.number,
      title: pr.title,
      url: pr.url,
      detail: 'Merged PR has no closing ticket reference and no human-applied exemption label.',
    };
  }

  const evidence = collectExemptionEvidence(pr.body, ticketPolicy.allowCrossRepo);
  if (evidence.justified) return null;

  return {
    kind: 'UNJUSTIFIED_TICKET_EXEMPTION',
    repo: slug,
    number: pr.ref.number,
    title: pr.title,
    url: pr.url,
    detail: `Merged PR carries exemption label(s) ${exemptionLabels.join(', ')} without a Refs #<N> reference or explicit justification.`,
  };
}

function buildRepeatedExemptionAnomaly(
  slug: string,
  exemptions: readonly ExemptionUse[],
  driftPolicy: ResolvedGovernanceConfig['ticketSync']['driftAudit'],
): DriftAnomaly | null {
  const threshold = driftPolicy.repeatExemptionThreshold;
  if (threshold <= 0 || exemptions.length < threshold) return null;

  const first = exemptions[0];
  if (!first) return null;
  const labels = [...new Set(exemptions.flatMap((entry) => entry.labels))].join(', ');
  const prNumbers = exemptions.map((entry) => `#${entry.record.ref.number}`).join(', ');

  return {
    kind: 'REPEATED_TICKET_EXEMPTION',
    repo: slug,
    number: first.record.ref.number,
    title: first.record.title,
    url: first.record.url,
    detail: `${exemptions.length} merged PRs used ticket-exemption labels (${labels}) within ${driftPolicy.lookbackDays}d (threshold ${threshold}): ${prNumbers}.`,
  };
}

/** Scans repositories for unlinked merged PRs, unjustified/repeated exemptions, stale open tickets, and completed-but-open Epics. */
export async function auditTicketDrift(
  adapter: IssueTrackerAdapter,
  repoSlugs: readonly string[],
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'] = DEFAULT_PR_POLICY.ticketPolicy,
  driftPolicy: ResolvedGovernanceConfig['ticketSync']['driftAudit'] = DEFAULT_TICKET_SYNC_POLICY.driftAudit,
  nowMs = Date.now(),
): Promise<DriftAuditReport> {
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

      const anomaly = auditMergedPr(slug, pr, ticketPolicy, exemptions);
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
}

/** Formats a `DriftAuditReport` as concise Markdown suitable for CI summaries or weekly digests. */
export function formatDriftAuditMarkdown(report: DriftAuditReport): string {
  const icon = report.ok ? '✅' : '⚠️';
  const lines = [
    `## ${icon} Ticket Drift Audit (${report.anomalies.length} anomalies across ${report.reposAudited.length} repos)`,
    '',
    `- **Lookback Window:** Last ${report.lookbackDays} day(s)`,
    `- **Repositories:** ${report.reposAudited.join(', ') || 'none'}`,
  ];

  if (report.anomalies.length === 0) {
    lines.push('', 'Zero PR-to-ticket synchronization anomalies detected.');
    return lines.join('\n');
  }

  lines.push('', '### Anomalies', '');
  for (const item of report.anomalies) {
    lines.push(`- **[${item.kind}]** \`${item.repo}#${item.number}\` — ${item.title} (${item.detail})`);
  }

  return lines.join('\n');
}
