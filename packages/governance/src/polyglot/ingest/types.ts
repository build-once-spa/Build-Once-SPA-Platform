import type { ParsedCoverageTotals } from '#coverage-gate/coverageHelpers.ts';

/** Supported polyglot coverage report format identifier. */
export type PolyglotCoverageFormat = 'lcov' | 'jacoco' | 'cobertura';

/** Supported native linter adapter identifier. */
export type PolyglotLinterKind = 'go-vet' | 'ruff' | 'spotbugs';

/** Normalized severity level for polyglot static-analysis findings. */
export type PolyglotDiagnosticSeverity = 'error' | 'warning' | 'note';

/** Unified static-analysis finding emitted by SARIF 2.1.0 and native linter adapters. */
export interface NormalizedDiagnostic {
  readonly tool: string;
  readonly ruleId: string;
  readonly severity: PolyglotDiagnosticSeverity;
  readonly file: string;
  readonly line: number;
  readonly column?: number;
  readonly message: string;
  readonly helpUri?: string;
  readonly why?: string;
  readonly fixSuggestion?: string;
}

/** Per-file line, branch, and optional function coverage counts. */
export interface NormalizedCoverageFileMetrics {
  readonly file: string;
  readonly linesHit: number;
  readonly linesTotal: number;
  readonly branchesHit: number;
  readonly branchesTotal: number;
  readonly functionsHit?: number;
  readonly functionsTotal?: number;
}

/** Unified polyglot coverage report normalized into `coverage-gate` and `rfc-score` totals. */
export interface NormalizedCoverageReport {
  readonly format: PolyglotCoverageFormat;
  readonly linesHit: number;
  readonly linesTotal: number;
  readonly branchesHit: number;
  readonly branchesTotal: number;
  readonly functionsHit: number;
  readonly functionsTotal: number;
  readonly totals: ParsedCoverageTotals;
  readonly files: readonly NormalizedCoverageFileMetrics[];
}

/** CLI/config input pairing a polyglot coverage format with a report file path. */
export interface CoverageAdapterInput {
  readonly format: PolyglotCoverageFormat;
  readonly filePath: string;
}

/** CLI/config input pairing a native linter adapter kind with a report file path. */
export interface LinterAdapterInput {
  readonly linter: PolyglotLinterKind;
  readonly filePath: string;
}
