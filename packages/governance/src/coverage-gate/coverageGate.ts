import { DEFAULT_COVERAGE_THRESHOLDS } from '../config/defaults/governanceDefaults.ts';
import {
  defaultCoverageRunner,
  expandSimpleGlob,
  parseCoverageTotals,
  type CoverageCommandResult,
  type ParsedCoverageTotals,
} from './coverageHelpers.ts';
import { auditCoverageScope } from './coverageScopeAudit.ts';

export type { ParsedCoverageTotals };

/** Thresholds, globs, and optional command runner for RFC-001 §10.4 coverage enforcement. */
export interface CoverageGateOptions {
  readonly cwd: string;
  readonly minLines?: number;
  readonly minBranches?: number;
  readonly minFuncs?: number;
  readonly includes?: readonly string[];
  readonly excludes?: readonly string[];
  readonly testFiles: readonly string[];
  readonly isolatedTests?: readonly string[];
  readonly workers?: number;
  readonly auditScope?: boolean;
  readonly sourceRoots?: readonly string[];
  readonly documentedExclusions?: readonly string[];
  readonly runner?: (nodeArgs: readonly string[], cwd: string) => CoverageCommandResult;
  readonly asyncRunner?: (
    nodeArgs: readonly string[],
    cwd: string,
    env?: NodeJS.ProcessEnv,
  ) => Promise<CoverageCommandResult>;
}

/** Structured evaluation summary returned by `runCoverageGate` and `runCoverageGateAsync`. */
export interface CoverageGateReport {
  readonly ok: boolean;
  readonly testFiles: number;
  readonly totals: ParsedCoverageTotals | null;
  readonly thresholds: {
    readonly lines: number;
    readonly branches: number;
    readonly functions: number;
  };
  readonly failures: readonly string[];
}

/** Extracts concise failure diagnostics from combined test runner output. */
export const extractDiagnosticLines = (combined: string): string[] => {
  const lines = combined.split('\n').map((line) => line.trim()).filter(Boolean);
  const matched = lines.filter((line) => /^(not ok\b|✖|AssertionError|Error:|err:|message:)/i.test(line));
  return (matched.length > 0 ? matched : lines).slice(0, 8);
};

/** Evaluates coverage totals and scope violations against RFC-001 §10.4 thresholds. */
export const evaluateThresholds = (
  testCount: number,
  totals: ParsedCoverageTotals,
  thresholds: CoverageGateReport['thresholds'],
  scopeFailures: readonly string[],
): CoverageGateReport => {
  const failures: string[] = [...scopeFailures];
  if (totals.linesPct < thresholds.lines) failures.push(`lines ${totals.linesPct}% < ${thresholds.lines}%`);
  if (totals.branchesPct < thresholds.branches) failures.push(`branches ${totals.branchesPct}% < ${thresholds.branches}%`);
  if (totals.funcsPct < thresholds.functions) failures.push(`functions ${totals.funcsPct}% < ${thresholds.functions}%`);

  return {
    ok: failures.length === 0,
    testFiles: testCount,
    totals,
    thresholds,
    failures,
  };
};

/** Resolves thresholds, expanded test globs, and scope-audit findings for coverage gate runs. */
export const resolveGateSetup = (options: CoverageGateOptions) => {
  const minLines = options.minLines ?? DEFAULT_COVERAGE_THRESHOLDS.minLines;
  const minBranches = options.minBranches ?? DEFAULT_COVERAGE_THRESHOLDS.minBranches;
  const minFuncs = options.minFuncs ?? DEFAULT_COVERAGE_THRESHOLDS.minFuncs;
  const thresholds = { lines: minLines, branches: minBranches, functions: minFuncs };

  const expandedTests = options.testFiles.flatMap((t) => expandSimpleGlob(t, options.cwd));
  const includes = options.includes ?? [];
  const excludes = options.excludes ?? ['**/__tests__/**'];

  const scopeFailures =
    expandedTests.length > 0 && options.auditScope
      ? auditCoverageScope({
        rootDir: options.cwd,
        sourceRoots: options.sourceRoots ?? ['src', 'packages'],
        includes,
        excludes,
        ...(options.documentedExclusions ? { documentedExclusions: options.documentedExclusions } : {}),
      }).violations
      : [];

  return {
    thresholds,
    expandedTests,
    includes,
    excludes,
    scopeFailures,
  };
};

/** Runs Node native test coverage synchronously and enforces RFC-001 §10.4 safety floors. */
export const runCoverageGate = (options: CoverageGateOptions): CoverageGateReport => {
  const { thresholds, expandedTests, includes, excludes, scopeFailures } = resolveGateSetup(options);
  if (expandedTests.length === 0) {
    return {
      ok: false,
      testFiles: 0,
      totals: null,
      thresholds,
      failures: ['zero test files matched'],
    };
  }

  const nodeArgs = [
    '--test',
    '--experimental-test-coverage',
    ...includes.map((inc) => `--test-coverage-include=${inc}`),
    ...excludes.map((exc) => `--test-coverage-exclude=${exc}`),
    ...expandedTests,
  ];

  const runner = options.runner ?? defaultCoverageRunner;
  const proc = runner(nodeArgs, options.cwd);
  const combined = `${proc.stdout}\n${proc.stderr}`;
  const totals = parseCoverageTotals(combined);

  if (proc.status !== 0 || !totals) {
    return {
      ok: false,
      testFiles: expandedTests.length,
      totals,
      thresholds,
      failures: [`test exit=${proc.status ?? 1}, parsedTotals=${Boolean(totals)}`, ...extractDiagnosticLines(combined)],
    };
  }

  return evaluateThresholds(expandedTests.length, totals, thresholds, scopeFailures);
};
