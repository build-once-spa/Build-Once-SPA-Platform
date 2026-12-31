import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_COVERAGE_THRESHOLDS, DEFAULT_RFC_DOC_URLS } from '#config/defaults/governanceDefaults.ts';
import type { RfcScoreFinding, RfcScoreOptions } from '../rfc/types/score.ts';
import { loadPolyglotCoverage } from './ingest/coverageLoader.ts';
import { loadNativeLinterFindings } from './ingest/linterAdapters.ts';
import type { NormalizedCoverageReport } from './ingest/types.ts';
import { loadExternalSarifFiles } from './sarifIngest.ts';
import { resolveTargetSpec } from './targetMatrix.ts';
import { evaluatePolyglotTyping } from './typingTopology.ts';

/** Evaluates polyglot typing topology, external SARIF 2.1.0, native linters, and polyglot coverage for `runRfcScore`. */
export const evaluatePolyglotAndSarifFindings = (
  targetFiles: readonly string[],
  options: RfcScoreOptions,
  warnOnly: boolean,
): {
  readonly findings: readonly RfcScoreFinding[];
  readonly sarifFindingsCount: number;
  readonly polyglotCoverage?: NormalizedCoverageReport;
} => {
  const findings: RfcScoreFinding[] = [];
  const shouldRunPolyglot =
    options.typingStrictness !== undefined ||
    (options.target !== undefined && resolveTargetSpec(options.target).language !== 'typescript');

  if (shouldRunPolyglot) {
    const changedSet = options.changedFiles ? new Set(options.changedFiles) : null;
    const inputs = targetFiles
      .map((relPath) => {
        const full = path.join(options.rootDir, relPath);
        if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return null;

        return {
          relPath,
          content: fs.readFileSync(full, 'utf8'),
          isChangedFile: changedSet ? changedSet.has(relPath) : !options.allFiles,
        };
      })
      .filter((item): item is { relPath: string; content: string; isChangedFile: boolean } => item !== null);

    findings.push(...evaluatePolyglotTyping(inputs, options.target, options.typingStrictness, warnOnly).findings);
  }

  const sarifFindings =
    options.sarifIn && options.sarifIn.length > 0
      ? loadExternalSarifFiles(options.rootDir, options.sarifIn, { warnOnly })
      : [];

  const linterFindings =
    options.lintersIn && options.lintersIn.length > 0
      ? loadNativeLinterFindings(options.rootDir, options.lintersIn, { warnOnly })
      : [];

  let polyglotCoverage: NormalizedCoverageReport | undefined;
  const coverageFindings: RfcScoreFinding[] = [];
  if (options.coverageIn && options.coverageIn.length > 0) {
    polyglotCoverage = loadPolyglotCoverage(options.rootDir, options.coverageIn);
    const minLines = options.coverageMinLines ?? DEFAULT_COVERAGE_THRESHOLDS.minLines;
    const minBranches = options.coverageMinBranches ?? DEFAULT_COVERAGE_THRESHOLDS.minBranches;
    const failures: string[] = [];

    if (polyglotCoverage.totals.linesPct < minLines) {
      failures.push(`lines ${polyglotCoverage.totals.linesPct}% < ${minLines}%`);
    }
    if (polyglotCoverage.totals.branchesPct < minBranches) {
      failures.push(`branches ${polyglotCoverage.totals.branchesPct}% < ${minBranches}%`);
    }

    if (failures.length > 0) {
      coverageFindings.push({
        ruleId: 'POLYGLOT-COVERAGE-FLOOR',
        rfc: 'RFC-001',
        section: '§10.4',
        tier: 'MUST',
        engine: 'pattern',
        blocking: !warnOnly,
        file: options.coverageIn[0]?.filePath ?? 'coverage',
        line: 1,
        message: `Polyglot ${polyglotCoverage.format} coverage below floor: ${failures.join('; ')}.`,
        why: 'RFC-001 §10.4 requires line and branch coverage to meet configured minimum thresholds.',
        fixSuggestion: `Increase test coverage to at least ${minLines}% lines and ${minBranches}% branches.`,
        docUrl: DEFAULT_RFC_DOC_URLS.rfc001Testing,
        penalty: 15,
      });
    }
  }

  return {
    findings: [...findings, ...sarifFindings, ...linterFindings, ...coverageFindings],
    sarifFindingsCount: sarifFindings.length,
    ...(polyglotCoverage === undefined ? {} : { polyglotCoverage }),
  };
};
