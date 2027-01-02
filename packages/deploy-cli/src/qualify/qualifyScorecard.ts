import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { QualifyReport } from './types.ts';

/** Formats a `QualifyReport` as a compact, human-readable Markdown scorecard. */
export const formatQualifyMarkdown = (report: QualifyReport): string => {
  const lines: string[] = [
    `# Release Qualification Scorecard — ${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL}`,
    '',
    `- **Target URL:** ${report.url}`,
    `- **Timestamp:** ${report.timestamp}`,
    `- **Total Violations:** ${report.totalViolations}`,
  ];

  if (report.shaCheck) {
    lines.push(`- **Version SHA Check:** ${report.shaCheck.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} — ${report.shaCheck.detail}`);
  }
  if (report.artifactPurity) {
    lines.push(
      `- **Artifact Purity (${report.artifactPurity.scannedFiles} files):** ${report.artifactPurity.ok ? CHECK_STATUS.PASS : `${CHECK_STATUS.FAIL} (${report.artifactPurity.findings.length} finding(s))`}`,
    );
  }

  lines.push('', '## Route & Viewport Matrix', '', '| Route | Viewport | Status | CLS | Overflow | Transition | Feedback | Violations |', '| --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const r of report.routes) {
    const m = r.metrics;
    const fb = m.inputFeedbackMs === null ? 'n/a' : `${m.inputFeedbackMs}ms`;
    lines.push(
      `| ${r.route} | ${r.viewport} | ${r.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} | ${m.cls.toFixed(3)} | ${m.horizontalOverflowPx}px | ${m.routeTransitionMs}ms | ${fb} | ${r.violations.length} |`,
    );
  }

  if (report.artifactPurity && report.artifactPurity.findings.length > 0) {
    lines.push('', '## Artifact Purity Findings', '');
    for (const f of report.artifactPurity.findings) {
      lines.push(`- \`${f.file}\` (${f.kind}): ${f.detail}`);
    }
  }

  const failingRoutes = report.routes.filter((r) => r.violations.length > 0);
  if (failingRoutes.length > 0) {
    lines.push('', '## Violation Details', '');
    for (const r of failingRoutes) {
      lines.push(`### ${r.route} (${r.viewport})`);
      for (const v of r.violations) {
        lines.push(`- **[${v.category}/${v.code}]** ${v.detail}`);
      }
    }
  }

  return lines.join('\n');
};
