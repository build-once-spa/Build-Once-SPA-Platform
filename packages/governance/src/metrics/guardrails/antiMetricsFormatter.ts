import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { AntiMetricsGuardrailReport } from './types.ts';

/** Formats an `AntiMetricsGuardrailReport` as deterministic GitHub-Flavored Markdown. */
export const formatAntiMetricsReportMarkdown = (report: AntiMetricsGuardrailReport): string => {
  const status = !report.enabled ? 'DISABLED' : report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL;
  const lines: string[] = [
    `## Anti-Metrics & Fairness Guardrails (${status})`,
    '',
    `- **Schema Version:** \`${report.schemaVersion}\``,
    `- **Scope:** \`${report.scope}\``,
    `- **Min Consecutive Periods:** ${report.config.minConsecutivePeriodsForLevelDecision}`,
    `- **Checked:** ${report.checkedCounts.legacyAssessments} legacy assessment(s), ${report.checkedCounts.collaborationSignals} collaboration signal(s), ${report.checkedCounts.levelCandidates} level candidate(s)`,
  ];

  if (report.violations.length === 0) {
    lines.push('', 'No fairness or anti-metrics guardrail violations detected.');
    return lines.join('\n');
  }

  lines.push('', '| Code | Subject | Message | Remediation |', '| --- | --- | --- | --- |');
  for (const v of report.violations) {
    lines.push(`| \`${v.code}\` | \`${v.subject}\` | ${v.message} | ${v.remediation} |`);
  }
  return lines.join('\n');
};
