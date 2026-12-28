import type { GovernanceConfig } from '../types/governance.ts';
import type { LintSiblingPathsConfig, LintStrictHygieneConfig } from '../types/lintPolicy.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';
import type { LintStructureConfig } from '../types/structurePolicy.ts';
import { mergeEmptyDirsConfig } from './mergeEmptyDirs.ts';
import {
  mergeGranularImportsConfig,
  mergeModuleExportsConfig,
  mergeUnusedSymbolsConfig,
  mergeUpwardImportDepthConfig,
} from './mergeEncapsulationPolicies.ts';
import {
  mergeDependencyDepthConfig,
  mergeDirectoryLandingReadmesConfig,
  mergeSpaSrcTopologyConfig,
} from './mergeStructurePolicies.ts';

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

function mergeStructureConfig(
  base: ResolvedGovernanceConfig['lint']['structure'],
  override?: LintStructureConfig,
): ResolvedGovernanceConfig['lint']['structure'] {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    softMaxLoc: override.softMaxLoc ?? base.softMaxLoc,
    hardMaxLoc: override.hardMaxLoc ?? base.hardMaxLoc,
    requireBarrels: override.requireBarrels ?? base.requireBarrels,
    noSiblingShims: override.noSiblingShims ?? base.noSiblingShims,
    oneClassPerFile: override.oneClassPerFile ?? base.oneClassPerFile,
    maxFilesPerDir: override.maxFilesPerDir ?? base.maxFilesPerDir,
    strictTsConfig: override.strictTsConfig ?? base.strictTsConfig,
    requiredTsCompilerFlags: override.requiredTsCompilerFlags ?? base.requiredTsCompilerFlags,
    requireColocatedUnitTests: override.requireColocatedUnitTests ?? base.requireColocatedUnitTests,
    domainTypePurity: override.domainTypePurity ?? base.domainTypePurity,
    noEmptyTypeModules: override.noEmptyTypeModules ?? base.noEmptyTypeModules,
    noAdHocTypesFiles: override.noAdHocTypesFiles ?? base.noAdHocTypesFiles,
    requireTypeBarrelReExport: override.requireTypeBarrelReExport ?? base.requireTypeBarrelReExport,
    runtimeVersionFloor: override.runtimeVersionFloor ?? base.runtimeVersionFloor,
    workflowStageDag: override.workflowStageDag ?? base.workflowStageDag,
    directoryLandingReadmes: mergeDirectoryLandingReadmesConfig(
      base.directoryLandingReadmes,
      override.directoryLandingReadmes,
    ),
    spaSrcTopology: mergeSpaSrcTopologyConfig(base.spaSrcTopology, override.spaSrcTopology),
    dependencyDepth: mergeDependencyDepthConfig(base.dependencyDepth, override.dependencyDepth),
    upwardImportDepth: mergeUpwardImportDepthConfig(base.upwardImportDepth, override.upwardImportDepth),
    moduleExports: mergeModuleExportsConfig(base.moduleExports, override.moduleExports),
    unusedSymbols: mergeUnusedSymbolsConfig(base.unusedSymbols, override.unusedSymbols),
    granularImports: mergeGranularImportsConfig(base.granularImports, override.granularImports),
    requireMirroredUnitTests: override.requireMirroredUnitTests ?? base.requireMirroredUnitTests,
    coverageScopeAudit: override.coverageScopeAudit ?? base.coverageScopeAudit,
    coverageIncludes: override.coverageIncludes ?? base.coverageIncludes,
    coverageExcludes: override.coverageExcludes ?? base.coverageExcludes,
    coverageDocumentedExclusions: override.coverageDocumentedExclusions ?? base.coverageDocumentedExclusions,
    subpathAbsoluteImports: override.subpathAbsoluteImports ?? base.subpathAbsoluteImports,
    maxRelativeDepth: override.maxRelativeDepth ?? base.maxRelativeDepth,
    forbidTsConfigPaths: override.forbidTsConfigPaths ?? base.forbidTsConfigPaths,
    compositionRootDefaults: override.compositionRootDefaults ?? base.compositionRootDefaults,
    compositionRootGlobs: override.compositionRootGlobs ?? base.compositionRootGlobs,
    envAllowedGlobs: override.envAllowedGlobs ?? base.envAllowedGlobs,
    forbiddenRepoPatterns: override.forbiddenRepoPatterns ?? base.forbiddenRepoPatterns,
    livingDocsSync: override.livingDocsSync ?? base.livingDocsSync,
    handoffFreshness: override.handoffFreshness ?? base.handoffFreshness,
    handoffPath: override.handoffPath ?? base.handoffPath,
    staleHandoffHours: override.staleHandoffHours ?? base.staleHandoffHours,
    assignAtStart: override.assignAtStart ?? base.assignAtStart,
    clickableReferences: override.clickableReferences ?? base.clickableReferences,
    explicitMergeQueues: override.explicitMergeQueues ?? base.explicitMergeQueues,
    livingVisualDocs: override.livingVisualDocs ?? base.livingVisualDocs,
    explicitPackageBoundaries: override.explicitPackageBoundaries ?? base.explicitPackageBoundaries,
    cleanNpmTarball: override.cleanNpmTarball ?? base.cleanNpmTarball,
    noUnnecessaryJsFiles: override.noUnnecessaryJsFiles ?? base.noUnnecessaryJsFiles,
    jsFileAllowlist: dedupeStrings(base.jsFileAllowlist, override.jsFileAllowlist),
    sourceRoots: override.sourceRoots ?? base.sourceRoots,
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    allowedDirs: dedupeStrings(base.allowedDirs, override.allowedDirs),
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
    structure: mergeStructureConfig(base.structure, override.structure),
  };
}
