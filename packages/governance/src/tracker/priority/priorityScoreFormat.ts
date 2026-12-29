import type { ReconcilePriorityScoreReport } from '../types/priorityScore.ts';

/** Formats a Priority Score reconciliation report as concise Markdown for CI summaries. */
export const formatPriorityScoreMarkdown = (report: ReconcilePriorityScoreReport): string => {
  const icon = report.ok ? '✅' : '⚠️';
  const lines = [
    `## ${icon} Priority Score Reconcile (${report.dryRun ? 'dry-run' : 'applied'})`,
    '',
    `- **Boards:** ${report.boardsScanned} · **Items:** ${report.itemsScanned} · **Issues:** ${report.issuesScanned}`,
    `- **Schema/values:** fields +${report.fieldsCreated} / renamed ${report.fieldsRenamed} · values updated ${report.valuesUpdated} / cleared ${report.valuesCleared}`,
    `- **Drift:** detected ${report.changesDetected}, applied ${report.changesApplied} · missing metadata ${report.itemsMissingMetadata} issue(s) · rank advisories ${report.rankAdvisories.length}`,
  ];

  if (report.drift.length > 0) {
    lines.push('', '### Unresolved Drift', '');
    for (const item of report.drift.slice(0, 25)) {
      const issue = item.repo ? ` \`${item.repo}#${item.issueNumber}\`` : '';
      lines.push(`- **[${item.kind}]**${issue} [${item.projectId}] — expected ${item.expected}, actual ${item.actual}`);
    }
    if (report.drift.length > 25) lines.push(`- … and ${report.drift.length - 25} more drift row(s) (use --format json)`);
  }
  if (report.rankAdvisories.length > 0) {
    lines.push('', '### Default-Order Rank Advisories (optional when alternative metrics fit)', '');
    for (const row of report.rankAdvisories.slice(0, 10)) {
      lines.push(`- \`${row.repo}#${row.issueNumber}\` score ${row.score} → recommended rank ${row.recommendedRank}, current ${row.currentRank}`);
    }
    if (report.rankAdvisories.length > 10) lines.push(`- … and ${report.rankAdvisories.length - 10} more advisory row(s)`);
  }
  return lines.join('\n');
};
