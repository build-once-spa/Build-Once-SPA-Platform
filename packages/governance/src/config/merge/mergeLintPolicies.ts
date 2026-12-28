import type { LintFunctionsConfig, LintSiblingPathsConfig, LintStrictHygieneConfig } from '../types/lintPolicy.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] =>
  override ? [...new Set([...base, ...override])] : base;

/** Merges sibling-repo path check overrides while unioning allowed file entries. */
export const mergeSiblingPaths = (
  base: ResolvedGovernanceConfig['lint']['siblingPaths'],
  override?: LintSiblingPathsConfig,
): ResolvedGovernanceConfig['lint']['siblingPaths'] => {
  if (!override) return base;

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    siblingRepos: dedupeStrings(base.siblingRepos, override.siblingRepos),
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    excludeGlobs: override.excludeGlobs ?? base.excludeGlobs,
  };
};

/** Merges strict hygiene lint overrides while preserving theme patterns and allowlists. */
export const mergeStrictHygiene = (
  base: ResolvedGovernanceConfig['lint']['strictHygiene'],
  override?: LintStrictHygieneConfig,
): ResolvedGovernanceConfig['lint']['strictHygiene'] => {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    noNonNullAssertion: override.noNonNullAssertion ?? base.noNonNullAssertion,
    noUnsafeTypeAssertion: override.noUnsafeTypeAssertion ?? base.noUnsafeTypeAssertion,
    noCommentOnlyCatch: override.noCommentOnlyCatch ?? base.noCommentOnlyCatch,
    noPlatformMatchMedia: override.noPlatformMatchMedia ?? base.noPlatformMatchMedia,
    noInlineStyles: override.noInlineStyles ?? base.noInlineStyles,
    noRawHexColors: override.noRawHexColors ?? base.noRawHexColors,
    themeFilePatterns: override.themeFilePatterns ?? base.themeFilePatterns,
    uiDirs: override.uiDirs ?? base.uiDirs,
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
  };
};

/** Merges continuous arrow-first function policy overrides and structural exception flags. */
export const mergeFunctionsConfig = (
  base: ResolvedGovernanceConfig['lint']['functions'],
  override?: LintFunctionsConfig,
): ResolvedGovernanceConfig['lint']['functions'] => {
  if (!override) return base;
  const newFilesStrictness = override.newFilesStrictness ?? base.newFilesStrictness;
  const baseRef = override.baseRef ?? base.baseRef;
  const newFiles = override.newFiles ?? base.newFiles;

  return {
    mode: override.mode ?? base.mode,
    strictness: override.strictness ?? base.strictness,
    ...(newFilesStrictness !== undefined ? { newFilesStrictness } : {}),
    ...(baseRef !== undefined ? { baseRef } : {}),
    ...(newFiles !== undefined ? { newFiles } : {}),
    allowedCases: {
      classMethods: override.allowedCases?.classMethods ?? base.allowedCases.classMethods,
      generators: override.allowedCases?.generators ?? base.allowedCases.generators,
      overloads: override.allowedCases?.overloads ?? base.allowedCases.overloads,
      assertsPredicates: override.allowedCases?.assertsPredicates ?? base.allowedCases.assertsPredicates,
      explicitThisParam: override.allowedCases?.explicitThisParam ?? base.allowedCases.explicitThisParam,
      legacyCompatGlobs: dedupeStrings(base.allowedCases.legacyCompatGlobs, override.allowedCases?.legacyCompatGlobs),
    },
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
  };
};
