import type { RfcScoreFinding } from '../rfc/types/score.ts';

/** Supported governance target language families. */
export type TargetLanguage = 'typescript' | 'javascript' | 'python' | 'csharp-aspnet' | 'cpp';

/** Supported runtime profiles for TypeScript repositories. */
export type TypeScriptRuntime =
  | 'browser-modern'
  | 'browser-es2017-tv'
  | 'node-esm'
  | 'react'
  | 'vue'
  | 'angular'
  | 'multi-framework-migration';

/** Supported runtime profiles for JavaScript repositories. */
export type JavaScriptRuntime = 'browser-modern' | 'node-esm' | 'legacy-mixed';

/** Supported runtime profiles for Python repositories. */
export type PythonRuntime =
  | 'cpython-3.12'
  | 'pypy'
  | 'django-web'
  | 'fastapi'
  | 'data-ml-pipeline'
  | 'uv-ruff-strict';

/** Supported runtime profiles for C# / ASP.NET repositories. */
export type CSharpAspNetRuntime = 'dotnet-webapi' | 'nservicebus-worker' | 'legacy-mvc';

/** Supported runtime profiles for C++ repositories. */
export type CppRuntime = 'native-desktop' | 'game-recomp' | 'embedded';

/** Discriminated union of all supported target runtimes across all language families. */
export type TargetRuntime =
  | TypeScriptRuntime
  | JavaScriptRuntime
  | PythonRuntime
  | CSharpAspNetRuntime
  | CppRuntime;

/** Optional user-supplied language and runtime targeting specification. */
export interface TargetSpec {
  readonly language?: TargetLanguage;
  readonly runtime?: TargetRuntime;
}

/** Fully resolved language and runtime pair with validated defaults applied. */
export interface ResolvedTargetSpec {
  readonly language: TargetLanguage;
  readonly runtime: TargetRuntime;
}

/** Named shorthand presets mapping onto the continuous `[0, 1]` typing strictness scale. */
export type TypingStrictnessAlias = 'permissive' | 'gradual' | 'strict';

/** Path-glob zone override setting a local typing strictness floor inside a monorepo. */
export interface TypingZoneRule {
  readonly match: string;
  readonly level: number;
}

/** Continuous `[0, 1]` spatial typing topology with ratchet floors and lookahead warnings. */
export interface TypingTopologySpec {
  readonly default: number;
  readonly zones?: readonly TypingZoneRule[];
  readonly newCodeFloor?: number;
  readonly previewHorizon?: number;
}

/** Flexible typing strictness configuration accepting a scalar, alias, or full spatial topology. */
export type TypingStrictnessInput = number | TypingStrictnessAlias | TypingTopologySpec;

/** Effective strictness resolution for a single repository file. */
export interface ResolvedFileTypingStrictness {
  readonly effectiveLevel: number;
  readonly previewHorizon: number;
  readonly matchedZone: string | null;
}

/** Single monotone rule in the polyglot `[0, 1]` typing filtration. */
export interface PolyglotTypingRule {
  readonly id: string;
  readonly rfc: string;
  readonly section: string;
  readonly languages: readonly TargetLanguage[];
  readonly extensions: readonly string[];
  readonly tau: number;
  readonly title: string;
  readonly pattern: RegExp;
  readonly why: string;
  readonly fixSuggestion: string;
  readonly docUrl: string;
  readonly weight: number;
}

/** In-memory source file descriptor evaluated by the polyglot typing topology engine. */
export interface PolyglotFileInput {
  readonly relPath: string;
  readonly content: string;
  readonly isChangedFile?: boolean;
}

/** Structured evaluation output separating blocking findings from non-blocking lookahead previews. */
export interface PolyglotEvaluationResult {
  readonly target: ResolvedTargetSpec;
  readonly blockingFindings: readonly RfcScoreFinding[];
  readonly lookaheadWarnings: readonly RfcScoreFinding[];
  readonly findings: readonly RfcScoreFinding[];
}

/** Normalization options for ingesting external SARIF 2.1.0 analyzer reports. */
export interface SarifIngestOptions {
  readonly rfc?: string;
  readonly section?: string;
  readonly defaultWeight?: number;
  readonly warnOnly?: boolean;
  readonly rootDir?: string;
}
