/** Configuration for flagging empty authored directories in the repository lint pass (`#158`). */
export interface LintEmptyDirsConfig {
  readonly enabled?: boolean;
  readonly mode?: 'enforce' | 'audit';
  readonly excludeDirs?: readonly string[];
  readonly allowlist?: readonly string[];
}

/** Fully resolved empty-directory hygiene settings. */
export interface ResolvedLintEmptyDirsConfig {
  readonly enabled: boolean;
  readonly mode: 'enforce' | 'audit';
  readonly excludeDirs: readonly string[];
  readonly allowlist: readonly string[];
}

/** Configuration for detecting hardcoded sibling-repository filesystem/executable references (`#266`). */
export interface LintSiblingPathsConfig {
  readonly enabled?: boolean;
  readonly mode?: 'enforce' | 'audit';
  readonly siblingRepos?: readonly string[];
  readonly allowedFiles?: readonly string[];
  readonly excludeGlobs?: readonly string[];
}

/** Fully resolved sibling-repository path check settings. */
export interface ResolvedLintSiblingPathsConfig {
  readonly enabled: boolean;
  readonly mode: 'enforce' | 'audit';
  readonly siblingRepos: readonly string[];
  readonly allowedFiles: readonly string[];
  readonly excludeGlobs: readonly string[];
}

/** Enforcement mode for configurable strict TypeScript and UI hygiene AST checks. */
export type StrictHygieneMode = 'off' | 'audit' | 'enforce';

/** Configuration for stricter TypeScript assertion, platform-isolation, catch-block, and UI hygiene AST checks. */
export interface LintStrictHygieneConfig {
  readonly mode?: StrictHygieneMode;
  readonly noNonNullAssertion?: boolean;
  readonly noUnsafeTypeAssertion?: boolean;
  readonly noCommentOnlyCatch?: boolean;
  readonly noPlatformMatchMedia?: boolean;
  readonly noInlineStyles?: boolean;
  readonly noRawHexColors?: boolean;
  readonly themeFilePatterns?: readonly string[];
  readonly uiDirs?: readonly string[];
  readonly allowedFiles?: readonly string[];
}

/** Fully resolved strict hygiene AST check settings consumed by `runRfcLint`. */
export interface ResolvedLintStrictHygieneConfig {
  readonly mode: StrictHygieneMode;
  readonly noNonNullAssertion: boolean;
  readonly noUnsafeTypeAssertion: boolean;
  readonly noCommentOnlyCatch: boolean;
  readonly noPlatformMatchMedia: boolean;
  readonly noInlineStyles: boolean;
  readonly noRawHexColors: boolean;
  readonly themeFilePatterns: readonly string[];
  readonly uiDirs: readonly string[];
  readonly allowedFiles: readonly string[];
}

/** Explicit structural cases exempted from arrow-first function enforcement (`RFC-001 §5.4`). */
export interface LintFunctionCasesConfig {
  readonly classMethods?: boolean;
  readonly generators?: boolean;
  readonly overloads?: boolean;
  readonly assertsPredicates?: boolean;
  readonly explicitThisParam?: boolean;
  readonly legacyCompatGlobs?: readonly string[];
}

/** Resolved exception flags controlling which standard function forms remain permitted. */
export interface ResolvedLintFunctionCasesConfig {
  readonly classMethods: boolean;
  readonly generators: boolean;
  readonly overloads: boolean;
  readonly assertsPredicates: boolean;
  readonly explicitThisParam: boolean;
  readonly legacyCompatGlobs: readonly string[];
}

/** Continuous-strictness configuration for `RFC-001-PREFER-ARROW-FUNCTIONS`. */
export interface LintFunctionsConfig {
  readonly mode?: StrictHygieneMode;
  readonly strictness?: number;
  readonly newFilesStrictness?: number;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
  readonly allowedCases?: LintFunctionCasesConfig;
  readonly allowedFiles?: readonly string[];
}

/** Resolved continuous-strictness arrow-first function lint configuration. */
export interface ResolvedLintFunctionsConfig {
  readonly mode: StrictHygieneMode;
  readonly strictness: number;
  readonly newFilesStrictness?: number;
  readonly baseRef?: string;
  readonly newFiles?: readonly string[];
  readonly allowedCases: ResolvedLintFunctionCasesConfig;
  readonly allowedFiles: readonly string[];
}
