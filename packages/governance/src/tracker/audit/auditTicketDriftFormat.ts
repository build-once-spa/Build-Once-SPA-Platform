import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { collectExemptionEvidence, extractClosingTicketRefs } from '#pr/ticketPolicy.ts';
import type { DriftAnomaly, DriftAuditReport, PullRequestRecord } from '../types/tracker.ts';

/** Recorded exemption usage on a merged PR during drift scanning. */
export interface ExemptionUse {
  readonly record: PullRequestRecord;
  readonly labels: readonly string[];
}

/** Audits one merged pull request for ticket references and exemption justification. */
export const auditMergedPrForDrift = (
  slug: string,
  pr: PullRequestRecord,
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'],
  exemptions: ExemptionUse[],
): DriftAnomaly | null => {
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
};

/** Emits a `REPEATED_TICKET_EXEMPTION` anomaly when exemption count hits threshold. */
export const buildRepeatedExemptionAnomaly = (
  slug: string,
  exemptions: readonly ExemptionUse[],
  driftPolicy: ResolvedGovernanceConfig['ticketSync']['driftAudit'],
): DriftAnomaly | null => {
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
};

/** Formats a `DriftAuditReport` as concise Markdown suitable for CI summaries or weekly digests. */
export const formatDriftAuditMarkdown = (report: DriftAuditReport): string => {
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
};
