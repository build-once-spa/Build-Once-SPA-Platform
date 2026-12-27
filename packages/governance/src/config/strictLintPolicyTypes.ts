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

/** Default strict hygiene policy (`mode: 'off'` for strict backwards compatibility; enable via `'audit'` or `'enforce'`). */
export const DEFAULT_STRICT_HYGIENE_CONFIG: ResolvedLintStrictHygieneConfig = {
  mode: 'off',
  noNonNullAssertion: true,
  noUnsafeTypeAssertion: true,
  noCommentOnlyCatch: true,
  noPlatformMatchMedia: true,
  noInlineStyles: true,
  noRawHexColors: true,
  themeFilePatterns: ['theme', 'token', 'palette'],
  uiDirs: ['views', 'components', 'styles'],
  allowedFiles: [],
};
