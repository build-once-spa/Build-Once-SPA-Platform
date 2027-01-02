import type { LiteralCensusClass, TemplateCensusClass } from './literalCensusEnums.ts';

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

/** Single classified `TemplateExpression` AST node record. */
export interface ClassifiedTemplateRecord {
  readonly templateClass: TemplateCensusClass;
  readonly skeleton: string;
  readonly headPrefix: string;
  readonly file: string;
  readonly line: number;
}

/** Clustered delimited/extension literal variants sharing a normalized stem. */
export interface DelimitedStemCluster {
  readonly stem: string;
  readonly variants: readonly string[];
  readonly occurrences: number;
  readonly fileCount: number;
  readonly sample: LiteralOccurrenceSample;
}

/** Raw framed/delimited literal passed to `.includes()`, `.endsWith()`, or `.startsWith()`. */
export interface PredicateFramedHit {
  readonly file: string;
  readonly line: number;
  readonly method: 'includes' | 'endsWith' | 'startsWith';
  readonly literal: string;
}

/** Per-file classification output including `TemplateExpression` breakdown. */
export interface FileLiteralCensusResult {
  readonly file: string;
  readonly totalLiterals: number;
  readonly templateExpressionCount: number;
  readonly structuredTemplateCount: number;
  readonly templateProseOrGlueCount: number;
  readonly classCounts: Readonly<Record<LiteralCensusClass, number>>;
  readonly records: readonly ClassifiedLiteralRecord[];
  readonly templateRecords: readonly ClassifiedTemplateRecord[];
  readonly predicateFramedHits: readonly PredicateFramedHit[];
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

/** Top repeated template skeleton summary across `>= 2` files. */
export interface RepeatedTemplateEntry {
  readonly templateClass: TemplateCensusClass;
  readonly skeleton: string;
  readonly headPrefix: string;
  readonly occurrences: number;
  readonly fileCount: number;
  readonly sample: LiteralOccurrenceSample;
}

/** Top repeated `TemplateHead` prefix summary across `>= 2` files. */
export interface RepeatedTemplateHeadEntry {
  readonly headPrefix: string;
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
  readonly structuredTemplateCount: number;
  readonly templateProseOrGlueCount: number;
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
  readonly structuredTemplateCount: number;
  readonly templateProseOrGlueCount: number;
  readonly templateAccountingComplete: boolean;
  readonly classes: readonly ClassCountSummary[];
  readonly topRepeated: readonly RepeatedLiteralEntry[];
  readonly topRepeatedTemplates: readonly RepeatedTemplateEntry[];
  readonly topRepeatedTemplateHeads: readonly RepeatedTemplateHeadEntry[];
  readonly delimitedStemClusters: readonly DelimitedStemCluster[];
  readonly predicateFramedHits: readonly PredicateFramedHit[];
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
    readonly structuredTemplateCount: number;
    readonly templateProseOrGlueCount: number;
    readonly templateAccountingComplete: boolean;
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
