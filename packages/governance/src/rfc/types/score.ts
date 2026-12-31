import type { RfcLintOptions } from '#lint/rfcLint.ts';
import type { CoverageAdapterInput, LinterAdapterInput, NormalizedCoverageReport } from '#polyglot/ingest/types.ts';
import type { ResolvedTargetSpec, TargetSpec, TypingStrictnessInput } from '#polyglot/types.ts';
import type { WaiverTelemetry } from '#waivers/types.ts';
import type { RfcRuleAlias, RfcRuleDeprecation, RfcRuleLifecycle } from './lifecycle.ts';

/** RFC 2119 requirement severity tier for an executable compliance rule. */
export type RfcRuleTier = 'MUST' | 'SHOULD' | 'MAY';

/** Execution engine used to evaluate an executable RFC rule. */
export type RfcRuleEngine = 'ast' | 'file-metric' | 'pattern' | 'graph' | 'semantic';

/** Overall compliance gate outcome for an evaluated changeset. */
export type RfcScoreStatus = 'pass' | 'warn' | 'fail';

/** Single rule declaration loaded from an executable `rfc-manifest.json`. */
export interface RfcRuleSpec {
  readonly id: string;
  readonly rfc: string;
  readonly section: string;
  readonly title: string;
  readonly docUrl: string;
  readonly tier: RfcRuleTier;
  readonly weight: number;
  readonly appliesTo: readonly string[];
  readonly exclude?: readonly string[];
  readonly engine: RfcRuleEngine;
  readonly astRule?: string;
  readonly graphRule?: 'no-cycles';
  readonly metric?: 'max-loc' | 'max-words';
  readonly threshold?: number;
  readonly pattern?: string;
  readonly rubric?: string;
  readonly why: string;
  readonly fixSuggestion: string;
  readonly examplesRef?: string;
  readonly lastAudited?: string;
  readonly lifecycle?: RfcRuleLifecycle;
  readonly deprecation?: RfcRuleDeprecation;
}

/** Default scoring thresholds embedded inside an executable RFC manifest. */
export interface RfcManifestThresholds {
  readonly failUnder: number;
  readonly warnUnder: number;
  readonly failOnMust: boolean;
}

/** Top-level schema of a remote or local `rfc-manifest.json` specification. */
export interface RfcManifest {
  readonly schemaVersion: string;
  readonly version: string;
  readonly name: string;
  readonly description?: string;
  readonly homepage?: string;
  readonly defaultThresholds: RfcManifestThresholds;
  readonly rules: readonly RfcRuleSpec[];
  readonly ruleAliases?: readonly RfcRuleAlias[];
}

/** Single compliance finding pinpointing file, line, RFC clause, rationale, and fix. */
export interface RfcScoreFinding {
  readonly ruleId: string;
  readonly rfc: string;
  readonly section: string;
  readonly tier: RfcRuleTier;
  readonly engine: RfcRuleEngine;
  readonly blocking: boolean;
  readonly file: string;
  readonly line: number;
  readonly message: string;
  readonly why: string;
  readonly fixSuggestion: string;
  readonly docUrl: string;
  readonly penalty: number;
  readonly exampleRemediation?: { readonly examplesRef: string; readonly badSnippet?: string; readonly goodSnippet?: string };
}

/** Aggregated compliance metrics grouped by RFC identifier (e.g. `RFC-001`). */
export interface RfcBreakdownEntry {
  readonly rfc: string;
  readonly rulesEvaluated: number;
  readonly mustFindings: number;
  readonly shouldFindings: number;
  readonly penalty: number;
}
export type RfcFetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** Injectable options controlling RFC source resolution, diff scoping, thresholds, and outputs. */
export interface RfcScoreOptions {
  readonly rootDir: string; readonly rfcSource?: string; readonly rfcRepo?: string; readonly rfcRef?: string;
  readonly rawBaseUrl?: string; readonly manifestPath?: string; readonly floatingRefs?: readonly string[];
  readonly fetchTimeoutMs?: number; readonly skipDirs?: readonly string[]; readonly docBudgetExcludeGlobs?: readonly string[];
  readonly lintOptions?: Omit<RfcLintOptions, 'rootDir'>; readonly baseRef?: string; readonly allFiles?: boolean;
  readonly files?: readonly string[]; readonly failUnder?: number; readonly warnUnder?: number;
  readonly failOnMust?: boolean; readonly warnOnly?: boolean; readonly allowFloatingRef?: boolean;
  readonly strictRemote?: boolean; readonly aiAdvisory?: boolean; readonly aiEndpoint?: string;
  readonly aiModel?: string; readonly aiToken?: string; readonly markdownOut?: string; readonly sarifOut?: string;
  readonly target?: TargetSpec;
  readonly typingStrictness?: TypingStrictnessInput;
  readonly sarifIn?: readonly string[]; readonly coverageIn?: readonly CoverageAdapterInput[]; readonly lintersIn?: readonly LinterAdapterInput[];
  readonly coverageMinLines?: number; readonly coverageMinBranches?: number;
  readonly changedFiles?: readonly string[];
  readonly waiversPath?: string;
  readonly now?: Date;
  readonly fetchImpl?: RfcFetchLike;
  readonly resolveEnv?: (key: string) => string | undefined;
}

/** Complete compliance evaluation report returned by `runRfcScore`. */
export interface RfcScoreReport {
  readonly ok: boolean;
  readonly status: RfcScoreStatus;
  readonly score: number;
  readonly failUnder: number;
  readonly warnUnder: number;
  readonly warnOnly: boolean;
  readonly manifestVersion: string;
  readonly manifestSource: string;
  readonly manifestSourceMode: 'local' | 'remote' | 'fallback';
  readonly target?: ResolvedTargetSpec;
  readonly sarifFindingsCount?: number;
  readonly polyglotCoverage?: NormalizedCoverageReport;
  readonly filesEvaluated: number;
  readonly mechanicalRulesTotal?: number;
  readonly semanticRulesTotal?: number;
  readonly mustFindings: number;
  readonly shouldFindings: number;
  readonly advisoryFindings: number;
  readonly advisoryNote?: string;
  readonly waiverTelemetry?: WaiverTelemetry;
  readonly breakdown: readonly RfcBreakdownEntry[];
  readonly findings: readonly RfcScoreFinding[];
}
