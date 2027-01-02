import type { GovernanceConfig } from '../types/governance.ts';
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
  mergeFunctionsConfig,
  mergeInvariantsV262Config,
  mergePlacementConfig,
  mergeSiblingPaths,
  mergeStrictHygiene,
  mergeZeroDepSharedContractsConfig,
  mergeAtomicHydrationConfig,
  mergeProdBundlePurityConfig,
  mergeTotalCoupledRegistriesConfig,
  mergeClosedWorldEnumsConfig,
  mergeUxFloorConfig,
  mergePortKernelConfig,
  mergeOrphanDeferredConfig, mergeInlineUiCopyConfig, mergeConfigDefaultsConfig, mergeRegexDisciplineConfig,
} from './mergeLintPolicies.ts';
import {
  mergeDependencyDepthConfig,
  mergeDirectoryLandingReadmesConfig,
  mergeRuntimeEnginesConfig,
  mergeSpaSrcTopologyConfig,
} from './mergeStructurePolicies.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] => {
  if (!override) return base;
  return [...new Set([...base, ...override])];
};

const mergeStructureConfig = (
  base: ResolvedGovernanceConfig['lint']['structure'],
  override?: LintStructureConfig,
): ResolvedGovernanceConfig['lint']['structure'] => {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    softMaxLoc: override.softMaxLoc ?? base.softMaxLoc,
    hardMaxLoc: override.hardMaxLoc ?? base.hardMaxLoc,
    excludeImportsAndJsDoc: override.excludeImportsAndJsDoc ?? base.excludeImportsAndJsDoc,
    useFormattingInvariantLoc: override.useFormattingInvariantLoc ?? base.useFormattingInvariantLoc,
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
    packageMetadataHygiene: override.packageMetadataHygiene ?? base.packageMetadataHygiene,
    runtimeEngines: mergeRuntimeEnginesConfig(base.runtimeEngines, override.runtimeEngines),
    noUnnecessaryJsFiles: override.noUnnecessaryJsFiles ?? base.noUnnecessaryJsFiles,
    jsFileAllowlist: dedupeStrings(base.jsFileAllowlist, override.jsFileAllowlist),
    sourceRoots: override.sourceRoots ?? base.sourceRoots,
    allowedFiles: dedupeStrings(base.allowedFiles, override.allowedFiles),
    allowedDirs: dedupeStrings(base.allowedDirs, override.allowedDirs),
  };
};

/** Merges parameterized AST lint and sibling-path hygiene configuration blocks. */
export const mergeLintConfig = (
  base: ResolvedGovernanceConfig['lint'],
  override?: GovernanceConfig['lint'],
): ResolvedGovernanceConfig['lint'] => {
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
      antiGolf: {
        mode: override.readability?.antiGolf?.mode ?? base.readability.antiGolf.mode,
        maxLineLength: override.readability?.antiGolf?.maxLineLength ?? base.readability.antiGolf.maxLineLength,
      },
    },
    emptyDirs: mergeEmptyDirsConfig(base.emptyDirs, override.emptyDirs),
    siblingPaths: mergeSiblingPaths(base.siblingPaths, override.siblingPaths),
    strictHygiene: mergeStrictHygiene(base.strictHygiene, override.strictHygiene),
    functions: mergeFunctionsConfig(base.functions, override.functions),
    placement: mergePlacementConfig(base.placement, override.placement),
    structure: mergeStructureConfig(base.structure, override.structure),
    invariants: mergeInvariantsV262Config(base.invariants, override.invariants),
    zeroDepSharedContracts: mergeZeroDepSharedContractsConfig(
      base.zeroDepSharedContracts,
      override.zeroDepSharedContracts,
    ),
    atomicHydrationAndRouteCommit: mergeAtomicHydrationConfig(
      base.atomicHydrationAndRouteCommit,
      override.atomicHydrationAndRouteCommit,
    ),
    totalCoupledRegistries: mergeTotalCoupledRegistriesConfig(base.totalCoupledRegistries, override.totalCoupledRegistries),
    closedWorldEnums: mergeClosedWorldEnumsConfig(base.closedWorldEnums, override.closedWorldEnums),
    prodBundlePurity: mergeProdBundlePurityConfig(base.prodBundlePurity, override.prodBundlePurity),
    uxFloor: mergeUxFloorConfig(base.uxFloor, override.uxFloor),
    portKernel: mergePortKernelConfig(base.portKernel, override.portKernel),
    orphanDeferred: mergeOrphanDeferredConfig(base.orphanDeferred, override.orphanDeferred),
    inlineUiCopy: mergeInlineUiCopyConfig(base.inlineUiCopy, override.inlineUiCopy), configDefaults: mergeConfigDefaultsConfig(base.configDefaults, override.configDefaults),
    regexDiscipline: mergeRegexDisciplineConfig(base.regexDiscipline, override.regexDiscipline),
  };
};
