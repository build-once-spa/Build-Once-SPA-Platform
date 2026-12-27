import { DEFAULT_COVERAGE_THRESHOLDS } from '../config/defaults/index.ts';
import {
  defaultCoverageRunner,
  expandSimpleGlob,
  parseCoverageTotals,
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
  readonly auditScope?: boolean;
  readonly sourceRoots?: readonly string[];
  readonly documentedExclusions?: readonly string[];
  readonly runner?: (nodeArgs: readonly string[], cwd: string) => {
    status: number | null;
    stdout: string;
    stderr: string;
  };
}

/** Structured evaluation summary returned by `runCoverageGate`. */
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

/** Runs Node native test coverage and enforces RFC-001 §10.4 safety floors. */
export function runCoverageGate(options: CoverageGateOptions): CoverageGateReport {
  const minLines = options.minLines ?? DEFAULT_COVERAGE_THRESHOLDS.minLines;
  const minBranches = options.minBranches ?? DEFAULT_COVERAGE_THRESHOLDS.minBranches;
  const minFuncs = options.minFuncs ?? DEFAULT_COVERAGE_THRESHOLDS.minFuncs;
  const thresholds = { lines: minLines, branches: minBranches, functions: minFuncs };

  const expandedTests = options.testFiles.flatMap((t) => expandSimpleGlob(t, options.cwd));
  if (expandedTests.length === 0) {
    return {
      ok: false,
      testFiles: 0,
      totals: null,
      thresholds,
      failures: ['zero test files matched'],
    };
  }

  const includes = options.includes ?? [];
  const excludes = options.excludes ?? ['**/__tests__/**'];
  const scopeFailures = options.auditScope
    ? auditCoverageScope({
        rootDir: options.cwd,
        sourceRoots: options.sourceRoots ?? ['src', 'packages'],
        includes,
        excludes,
        ...(options.documentedExclusions ? { documentedExclusions: options.documentedExclusions } : {}),
      }).violations
    : [];

  const nodeArgs = [
    '--test',
    '--test-concurrency=1',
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
    const diagLines = combined
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => /^(not ok\b|✖|AssertionError|Error:|err:|message:)/i.test(line))
      .slice(0, 8);
    return {
      ok: false,
      testFiles: expandedTests.length,
      totals,
      thresholds,
      failures: [`test exit=${proc.status ?? 1}, parsedTotals=${Boolean(totals)}`, ...diagLines],
    };
  }

  const failures: string[] = [...scopeFailures];
  if (totals.linesPct < minLines) failures.push(`lines ${totals.linesPct}% < ${minLines}%`);
  if (totals.branchesPct < minBranches) {
    failures.push(`branches ${totals.branchesPct}% < ${minBranches}%`);
  }
  if (totals.funcsPct < minFuncs) failures.push(`functions ${totals.funcsPct}% < ${minFuncs}%`);

  return {
    ok: failures.length === 0,
    testFiles: expandedTests.length,
    totals,
    thresholds,
    failures,
  };
}
