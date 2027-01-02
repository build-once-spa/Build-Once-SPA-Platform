import type { LiteralCensusClass } from './literalCensusEnums.ts';

/** Sample location for a literal occurrence. */
export interface LiteralOccurrenceSample {
  readonly file: string;
  readonly line: number;
}

/** Single classified AST literal node record. */
export interface ClassifiedLiteralRecord {
  readonly literalClass: LiteralCensusClass;
  readonly value: string;
  readonly file: string;
  readonly line: number;
}

/** Per-file classification output including separate `TemplateExpression` count. */
export interface FileLiteralCensusResult {
  readonly file: string;
  readonly totalLiterals: number;
  readonly templateExpressionCount: number;
  readonly classCounts: Readonly<Record<LiteralCensusClass, number>>;
  readonly records: readonly ClassifiedLiteralRecord[];
}

/** Aggregated count and percentage for one `LiteralCensusClass`. */
export interface ClassCountSummary {
  readonly literalClass: LiteralCensusClass;
  readonly count: number;
  readonly percentage: number;
}

/** Top repeated literal value summary within a class or repo. */
export interface RepeatedLiteralEntry {
  readonly literalClass: LiteralCensusClass;
  readonly value: string;
  readonly occurrences: number;
  readonly fileCount: number;
  readonly sample: LiteralOccurrenceSample;
}

/** Highest-density file summary for scattered/total literals. */
export interface HighDensityFileEntry {
  readonly file: string;
  readonly totalLiterals: number;
  readonly scatteredLiterals: number;
  readonly templateExpressionCount: number;
}

/** Complete literal census report for a single repository root. */
export interface RepoLiteralCensusReport {
  readonly repoName: string;
  readonly rootDir: string;
  readonly commitSha: string;
  readonly fileCount: number;
  readonly totalLiterals: number;
  readonly classSum: number;
  readonly accountingComplete: boolean;
  readonly templateExpressionCount: number;
  readonly classes: readonly ClassCountSummary[];
  readonly topRepeated: readonly RepeatedLiteralEntry[];
  readonly topDensityFiles: readonly HighDensityFileEntry[];
}

/** Combined multi-repository literal census report. */
export interface LiteralCensusReport {
  readonly generatedAt: string;
  readonly topLimit: number;
  readonly classFilter: readonly LiteralCensusClass[] | undefined;
  readonly totals: {
    readonly repoCount: number;
    readonly fileCount: number;
    readonly totalLiterals: number;
    readonly classSum: number;
    readonly accountingComplete: boolean;
    readonly templateExpressionCount: number;
    readonly classes: readonly ClassCountSummary[];
  };
  readonly repos: readonly RepoLiteralCensusReport[];
}

/** Input options for `runLiteralCensus`. */
export interface LiteralCensusOptions {
  readonly repos: readonly { readonly name?: string; readonly rootDir: string; readonly commitSha?: string }[];
  readonly topLimit?: number;
  readonly classFilter?: readonly LiteralCensusClass[];
}
