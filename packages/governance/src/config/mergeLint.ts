import type { LintSiblingPathsConfig } from './lintPolicyTypes.ts';
import type { LintStrictHygieneConfig } from './strictLintPolicyTypes.ts';
import { mergeEmptyDirsConfig } from './mergeEmptyDirs.ts';
import type { GovernanceConfig, ResolvedGovernanceConfig } from './types.ts';

function dedupeStrings(base: readonly string[], override?: readonly string[]): readonly string[] {
  if (!override) return base;
  return [...new Set([...base, ...override])];
}

function mergeSiblingPaths(
  base: ResolvedGovernanceConfig['lint']['siblingPaths'],
  override?: LintSiblingPathsConfig,
): ResolvedGovernanceConfig['lint']['siblingPaths'] {
  if (!override) return base;

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    siblingRepos: dedupeStrings(base.siblingRepos, override.siblingRepos),
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    excludeGlobs: override.excludeGlobs ?? base.excludeGlobs,
  };
}

function mergeStrictHygiene(
  base: ResolvedGovernanceConfig['lint']['strictHygiene'],
  override?: LintStrictHygieneConfig,
): ResolvedGovernanceConfig['lint']['strictHygiene'] {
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
}

/** Merges parameterized AST lint and sibling-path hygiene configuration blocks. */
export function mergeLintConfig(
  base: ResolvedGovernanceConfig['lint'],
  override?: GovernanceConfig['lint'],
): ResolvedGovernanceConfig['lint'] {
  if (!override) return base;

  return {
    skipDirs: dedupeStrings(base.skipDirs, override.skipDirs),
    allowedCastFiles: dedupeStrings(base.allowedCastFiles, override.allowedCastFiles),
    forbiddenImports: dedupeStrings(base.forbiddenImports, override.forbiddenImports),
    boundaryDirs: {
      platform: override.boundaryDirs?.platform ?? base.boundaryDirs.platform,
      selectors: override.boundaryDirs?.selectors ?? base.boundaryDirs.selectors,
      controllers: override.boundaryDirs?.controllers ?? base.boundaryDirs.controllers,
    },
    readability: {
      maxBlockStatements: override.readability?.maxBlockStatements ?? base.readability.maxBlockStatements,
      minStatementsForSpanCheck: override.readability?.minStatementsForSpanCheck ?? base.readability.minStatementsForSpanCheck,
      maxBlockLines: override.readability?.maxBlockLines ?? base.readability.maxBlockLines,
      requireExportedJsDoc: override.readability?.requireExportedJsDoc ?? base.readability.requireExportedJsDoc,
    },
    emptyDirs: mergeEmptyDirsConfig(base.emptyDirs, override.emptyDirs),
    siblingPaths: mergeSiblingPaths(base.siblingPaths, override.siblingPaths),
    strictHygiene: mergeStrictHygiene(base.strictHygiene, override.strictHygiene),
  };
}
