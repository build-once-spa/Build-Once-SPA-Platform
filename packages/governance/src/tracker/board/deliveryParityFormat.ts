import type { ReconcileDeliveryParityReport } from '../types/deliveryParity.ts';

/** Formats a delivery parity report as concise Markdown for CI summaries. */
export const formatDeliveryParityMarkdown = (report: ReconcileDeliveryParityReport): string => {
  const icon = report.ok ? '✅' : '⚠️';
  const lines = [
    `## ${icon} Delivery Parity Reconcile (${report.dryRun ? 'dry-run' : 'applied'})`,
    '',
    `- **Boards:** ${report.boardsScanned} · **Items:** ${report.itemsScanned} · **Issues:** ${report.issuesScanned}`,
    `- **Changes:** detected ${report.changesDetected}, applied ${report.changesApplied} (labels +${report.labelsAdded}/-${report.labelsRemoved}, closed ${report.issuesClosed}, reopened ${report.issuesReopened}, board ${report.boardItemsUpdated})`,
  ];

  if (report.drift.length > 0) {
    lines.push('', '### Unresolved Drift', '');
    for (const item of report.drift) {
      const where = item.projectId ? ` [${item.projectId}]` : '';
      lines.push(`- **[${item.kind}]** \`${item.repo}#${item.issueNumber}\`${where} — expected ${item.expected}, actual ${item.actual}`);
    }
  }
  return lines.join('\n');
};
