import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { ChangesetReport } from '#changeset/index.ts';
import type { CoverageGateReport } from '#coverage-gate/coverageGate.ts';
import type { RfcLintReport } from '#lint/rfcLint.ts';
import type { RepoQualityContractResult } from '#pr/prContract.ts';
import type { PrGateReport } from '#pr/prGate.ts';
import type { RfcScoreReport } from '#rfc/types/score.ts';

/** Formats `build-once-gov lint --compact` as 1 line on pass or delta-only violations on failure. */
export const formatCompactLint = (report: RfcLintReport): string => {
  const wt = report.waiverTelemetry;
  const waiverSuffix = wt && wt.activeCount > 0 ? `, waivers=${wt.activeCount} (suppressed=${wt.suppressedCount ?? 0})` : '';
  if (report.ok) {
    const warnCount = report.warnings?.length ?? 0;
    const warningSuffix = warnCount > 0 ? `, ${warnCount} warning(s)` : '';
    return `PASS lint: 0 violations (${report.filesScanned} files${warningSuffix}${waiverSuffix})`;
  }

  const lines = report.violations.slice(0, 20).map((v) => `- ${v}`);
  const tail = report.violations.length > 20 ? `\n... +${report.violations.length - 20} more` : '';
  return `FAIL lint: ${report.violations.length} violation(s)${waiverSuffix}\n${lines.join('\n')}${tail}`;
};

/** Formats `build-once-gov rfc-score --compact` as 1 line on pass or delta-only findings on failure. */
export const formatCompactRfcScore = (report: RfcScoreReport): string => {
  const mech =
    report.mechanicalRulesTotal !== undefined
      ? `, mech=${report.mechanicalRulesTotal}/${report.mechanicalRulesTotal + (report.semanticRulesTotal ?? 0)}`
      : '';
  const wt = report.waiverTelemetry;
  const waiverSuffix = wt && wt.activeCount > 0
    ? `, waivers=${wt.activeCount} (suppressed=${wt.suppressedCount ?? 0}${wt.nearestExpiry ? `, nearest=${wt.nearestExpiry}` : ''})`
    : '';
  const header = `${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} rfc-score: ${report.score}/100 (MUST=${report.mustFindings}, SHOULD=${report.shouldFindings}, files=${report.filesEvaluated}${mech}${waiverSuffix})`;
  if (report.ok) return header;

  const items = report.findings
    .slice(0, 15)
    .map((f) => `${f.tier} ${f.ruleId} ${f.file}${f.line ? `:${f.line}` : ''}: ${f.message}`);
  const tail = report.findings.length > 15 ? `\n... +${report.findings.length - 15} more` : '';
  return `${header}\n${items.join('\n')}${tail}`;
};

/** Formats `build-once-gov check-changeset --compact` (1 line pass / delta failures). */
export const formatCompactChangeset = (report: ChangesetReport): string => {
  const errors = report.findings.filter((f) => f.severity === 'error');
  const warns = report.findings.filter((f) => f.severity === 'warn');
  if (report.ok) return `PASS check-changeset: 0 errors, ${warns.length} warn(s)`;

  return `FAIL check-changeset: ${errors.length} error(s)\n${errors.map((e) => `- [${e.code}] ${e.message}`).join('\n')}`;
};

/** Formats `build-once-gov check-pr --compact` (1 line pass / delta failures). */
export const formatCompactPr = (report: PrGateReport): string => {
  const errors = report.findings.filter((f) => f.severity === 'error');
  const warns = report.findings.filter((f) => f.severity === 'warn');
  if (report.ok) return `PASS check-pr: 0 errors, ${warns.length} warn(s)`;

  return `FAIL check-pr: ${errors.length} error(s)\n${errors.map((e) => `- [${e.code}] ${e.message}`).join('\n')}`;
};

/** Formats `build-once-gov check-quality --compact` (1 line pass / delta failures). */
export const formatCompactQuality = (report: RepoQualityContractResult): string => {
  if (report.ok) return `PASS check-quality: ${report.templatePath}`;

  return `FAIL check-quality (${report.templatePath}): missing [${report.missingSections.join(', ')}]`;
};

/** Formats `build-once-gov coverage-gate --compact` (1 line pass / delta failures). */
export const formatCompactCoverage = (report: CoverageGateReport): string => {
  const t = report.totals;
  const stats = t
    ? `lines=${t.linesPct.toFixed(1)}% branches=${t.branchesPct.toFixed(1)}% funcs=${t.funcsPct.toFixed(1)}%`
    : 'totals=unavailable';
  const line = `${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} coverage-gate: ${stats}`;
  if (report.ok) return line;

  return `${line}\n${report.failures.map((f) => `- ${f}`).join('\n')}`;
};
