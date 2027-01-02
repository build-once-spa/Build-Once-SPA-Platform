export {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from '../config/defaults/encapsulationDefaults.ts';
export {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_FUNCTIONS_CONFIG,
  DEFAULT_PLACEMENT_CONFIG,
  DEFAULT_RUNTIME_ENGINES_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRICT_CLOSED_PARAMS_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
} from '../config/defaults/lintDefaults.ts';
export type { DependencyDepthMode, LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig } from '../config/types/dependencyDepthPolicy.ts';
export type {
  EncapsulationCheckMode,
  EncapsulationCheckScope,
  LintGranularImportsConfig,
  LintModuleExportsConfig,
  LintUnusedSymbolsConfig,
  LintUpwardImportDepthConfig,
  ResolvedLintGranularImportsConfig,
  ResolvedLintModuleExportsConfig,
  ResolvedLintUnusedSymbolsConfig,
  ResolvedLintUpwardImportDepthConfig,
} from '../config/types/encapsulationPolicy.ts';
export type {
  LintFunctionCasesConfig,
  LintFunctionsConfig,
  LintPlacementConfig,
  LintPlacementMode,
  LintPlacementPackageMetadata,
  LintStrictHygieneConfig,
  PackageEnvironmentKind,
  PackageLifecycleKind,
  ResolvedLintFunctionCasesConfig,
  ResolvedLintFunctionsConfig,
  ResolvedLintPlacementConfig,
  ResolvedLintStrictHygieneConfig,
  StrictHygieneMode,
} from '../config/types/lintPolicy.ts';
export type {
  DirectoryLandingReadmeExemption,
  DirectoryLandingReadmesMode,
  LintDirectoryLandingReadmesConfig,
  LintSpaSrcTopologyConfig,
  LintStructureConfig,
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintSpaSrcTopologyConfig,
  ResolvedLintStructureConfig,
  ResolvedRuntimeEnginesPolicyConfig,
  RuntimeEnginesPolicyConfig,
  StructureCheckMode,
} from '../config/types/structurePolicy.ts';
export { analyzeWorkspaceDependencyDepth, checkWorkspaceDependencyDepth } from './dependencyDepthCheck.ts';
export type { WorkspaceDependencyDepthCheckResult, WorkspaceDependencyDepthReport, WorkspacePackageDepthMetric } from './dependencyDepthCheck.ts';
export { formatDependencyDepthMarkdown, formatDependencyDepthTable } from './dependencyDepth/dependencyDepthFormat.ts';
export { checkDomainTypeModuleFile, checkTypeBarrelReExports } from './domainTypesCheck.ts';
export { checkDirectoryLandingReadmes, resolveDirectoryLandingReadmesMode } from './v250/directoryLandingReadmeCheck.ts';
export type { SpaImportBoundaryOptions } from './v250/spaTopologyImports.ts';
export { checkEmptyDirectories, DEFAULT_EMPTY_DIRS_CONFIG, type EmptyDirectoryViolation, type LintEmptyDirsConfig, type ResolvedLintEmptyDirsConfig } from './emptyDirCheck.ts';
export { checkSemanticReadability } from './readability/readabilityChecks.ts';
export { checkAntiGolf } from './readability/antiGolfCheck.ts'; export { formatTypeScriptSource } from './readability/codeFormatEngine.ts';
export { computeFileLocMetric, countLogicalAstLoc, countModularLoc } from './readability/modularLoc.ts';
export type { AntiGolfConfig, AntiGolfRuleCode, ModularLocMetric, ModularLocOptions, ResolvedAntiGolfConfig } from './readability/types.ts';
export { checkSingleLifecycleOwner } from './lifecycle/lifecycleOwnerCheck.ts'; export { checkPairedGlobalListeners } from './lifecycle/pairedGlobalListenersCheck.ts';
export { checkRuntimeVersionFloor, checkWorkflowHygiene, checkWorkflowHygieneWarnings } from './repoStaticChecks.ts'; export { runRfcLint, type RfcLintOptions, type RfcLintReport } from './rfcLint.ts';
export { checkSiblingRepoPaths, DEFAULT_SIBLING_PATHS_CONFIG } from './siblingPathCheck.ts';
export type {
  LintSiblingPathsConfig,
  ResolvedLintSiblingPathsConfig,
  SiblingPathViolation,
} from './siblingPathCheck.ts';
export { checkStrictHygiene } from './strictHygieneChecks.ts';
export type { StrictHygieneFileInput } from './strictHygieneChecks.ts';
export { checkRepoStructure, countExportedClasses, type FileStructureMetric } from './structureCheck.ts';
export { checkSpaSrcTopology, type SpaTopologyCheckOptions } from './spaTopologyCheck.ts';
export { checkStrictTsConfig } from './tsconfigCheck.ts'; export { checkWorkspaceSourceConditions } from './workspaceTsconfigCheck.ts'; export { checkEscapeHatchConfig, type EscapeHatchLintOptions } from './escapeHatch/escapeHatchLintCheck.ts';
export { auditUnstartedAutoAssignedIssues, checkAssignAtStartTemplates, type AssignedIssueRecord, type AssignmentDriftReport } from './v249/assignAtStartCheck.ts';
export { checkCompositionRootDefaults, type CompositionRootCheckOptions } from './v249/compositionRootConfigCheck.ts';
export { checkLivingPackageDocsSync, type LivingDocsSyncOptions } from './v249/livingDocsSyncCheck.ts';
export { checkMirroredUnitTests, type MirroredTestsConfig } from './v249/mirroredTestsCheck.ts';
export { checkClickableReferences, checkExplicitMergeQueueArtifacts, type ClickableReferenceOptions, type ExplicitMergeQueueOptions } from './v249/referenceAndQueueCheck.ts';
export { checkSubpathAbsoluteImports, type SubpathImportsCheckOptions } from './v249/subpathImportsCheck.ts';
export { runV249StructureChecks } from './v249/v249Checks.ts';
export { checkLivingVisualDocs, type VisualDocsCheckOptions, type VisualManifestEntry } from './v249/visualDocsCheck.ts';
export { runEncapsulationChecks } from './encapsulation/encapsulationRunner.ts';
export { checkModuleExports, countModuleExports } from './encapsulation/moduleExportsCheck.ts';
export { resolveNewlyAddedTsFiles, resolveTargetTsFiles } from './encapsulation/newFilesResolver.ts';
export { buildWorkspacePackageMap, collectPackageEntrypoints, resolveImportSpecifier } from './encapsulation/specifierResolver.ts';
export { checkUnusedExports, collectDeclaredExports } from './encapsulation/unusedExportsCheck.ts';
export { checkUnusedImports, checkUnusedImportsInFile } from './encapsulation/unusedImportsCheck.ts';
export { checkUpwardImportDepth } from './encapsulation/upwardImportDepthCheck.ts';
export type { ModuleExportCounts } from './encapsulation/moduleExportsCheck.ts';
export type { WorkspacePackageEntry } from './encapsulation/specifierResolver.ts';
export type { DeclaredExportSymbol } from './encapsulation/unusedExportsCheck.ts';
export { GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID } from './granularImports/constants.ts';
export { runGranularImportsChecks } from './granularImports/granularImportsRunner.ts';
export { checkExhaustiveTypedRegistries } from './v262/exhaustiveRegistryCheck.ts';
export { checkLazyNonEntryRoutes } from './v262/lazyNonEntryRoutesRule.ts'; export { NO_STATIC_DEFERRED_IMPORT_RULE, checkNoStaticDeferredImport } from './v262/noStaticDeferredImportRule.ts';
export type { LazyNonEntryRoutesResult } from './v262/lazyNonEntryRoutesRule.ts';
export { checkNoSynonymAliases } from './v262/noSynonymAliasesCheck.ts';
export { checkReflectAnyEscape } from './v262/reflectEscapeCheck.ts';
export { checkSoundTypeGuards } from './v262/soundTypeGuardsRule.ts'; export { checkWorkspaceDepAndDirHygiene } from './v262/workspaceHygieneCheck.ts';
export { checkOrphanDeferredModules } from './orphanDeferred/orphanDeferredCheck.ts'; export { ORPHAN_DEFERRED_DEFAULTS, ORPHAN_DEFERRED_MODE, ORPHAN_DEFERRED_RULE_ID, isOrphanDeferredMode } from '#config/defaults/orphanDeferredDefaults.ts'; export { ORPHAN_DEFERRED_AST_RULE_KEY, ORPHAN_DEFERRED_GENERIC_PARENTS } from '#config/defaults/orphanDeferredRuleDefaults.ts'; export type { LintOrphanDeferredConfig, OrphanDeferredCheckResult, OrphanDeferredMode, ResolvedLintOrphanDeferredConfig } from './orphanDeferred/types.ts';
export { checkNamespaceAndReexportInFile } from './granularImports/namespaceAndReexportCheck.ts';
export { checkPreferSubpathInFile } from './granularImports/preferSubpathCheck.ts';
export { checkSelfBarrelImportsInFile } from './granularImports/selfBarrelCheck.ts';
export { checkStrictTypeOnlyImportsInFile } from './granularImports/strictTypeImportCheck.ts';
export { collectExportedSymbolsFromEntry } from './granularImports/subpathExportCollector.ts';
export { createSubpathLookupCache, getPackageSubpathIndex, lookupUniqueSubpathForSymbol } from './granularImports/subpathLookup.ts';
export type { PackageSubpathIndex, SubpathLookupCache } from './granularImports/subpathLookup.ts';
export { checkWorkflowStageDag } from './workflowDagCheck.ts';
export { checkPackageMetadataHygiene } from './v253/packageMetadataCheck.ts';
export { checkRuntimeEngines } from './v257/runtimeEngineCheck.ts';
export { classifyPackageRuntime, type PackageRuntimeClass, type PackageRuntimeClassification } from './v257/runtimeEngineClassifier.ts'; export { checkCrossPackageSeamDuplicates } from './closedWorldEnums/crossPackageSeamCheck.ts';
export { checkContractSourceAst, collectContractSourceFiles } from './zeroDepContracts/contractAstChecks.ts';
export { checkContractPackageManifest, discoverContractPackages, type ContractPackageDescriptor } from './zeroDepContracts/contractPackageDiscovery.ts';
export { checkZeroDepSharedContracts, type ZeroDepContractsCheckResult } from './zeroDepContracts/zeroDepSharedContractsCheck.ts';
export type { LintZeroDepSharedContractsConfig, ResolvedLintZeroDepSharedContractsConfig, ZeroDepSharedContractsMode } from './zeroDepContracts/types.ts';
export { checkAtomicHydrationAndRouteCommit } from './atomicHydration/atomicHydrationCheck.ts';
export { checkPrematureRouteAttributeFlip } from './atomicHydration/routeAttributeCheck.ts'; export { checkUnguardedOverlayHydration } from './atomicHydration/overlayHydrationCheck.ts'; export { checkCssHydrationStability } from './atomicHydration/cssStabilityCheck.ts';
export type { AtomicHydrationCheckResult, AtomicHydrationMode, LintAtomicHydrationConfig, ResolvedLintAtomicHydrationConfig } from './atomicHydration/types.ts';
export { checkTotalCoupledRegistries } from './totalCoupledRegistries/totalCoupledRegistriesCheck.ts'; export { checkUncoupledPairedRegistries } from './totalCoupledRegistries/pairedRegistryCheck.ts'; export { checkSilentFallbackResolvers } from './totalCoupledRegistries/silentFallbackCheck.ts'; export { checkClosedWorldDispatch } from './totalCoupledRegistries/closedWorldDispatchCheck.ts'; export { checkEventChannelDispatch } from './totalCoupledRegistries/eventChannelDispatchCheck.ts';
export { UnknownRegistryKeyError, assertSpanCoverage, checkSpanCoverage, type GovernanceSpanCoverageMismatch, type GovernanceSpanCoverageResult } from './totalCoupledRegistries/spanCoverage.ts';
export type { LintTotalCoupledRegistriesConfig, ResolvedLintTotalCoupledRegistriesConfig, TotalCoupledRegistriesCheckResult, TotalCoupledRegistriesMode } from './totalCoupledRegistries/types.ts';
export { checkClosedWorldEnums } from './closedWorldEnums/closedWorldEnumsCheck.ts'; export type { ClosedWorldEnumsCheckResult, ClosedWorldEnumsMode, LintClosedWorldEnumsConfig, ResolvedLintClosedWorldEnumsConfig } from './closedWorldEnums/types.ts';
export { checkPreferArrowFunctions, resolveArrowStrictnessTiers, type ArrowEnforcementTier } from './v254/preferArrowFunctionsCheck.ts';
export { checkDependencyGravity } from './placement/dependencyGravityCheck.ts'; export { checkDisconnectedIslands } from './placement/disconnectedIslandCheck.ts'; export { checkGenericBuckets } from './placement/genericBucketCheck.ts';
export { checkLifecycleBoundaries } from './placement/lifecycleEnvCheck.ts';
export { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './placement/packageDiscovery.ts'; export { runPlacementChecks } from './placement/placementRunner.ts';
export { checkSkillDomainAffinity } from './placement/skillDomainAffinityCheck.ts'; export type { PlacementCheckResult, PlacementPackageContext } from './placement/types.ts';
export { checkPortKernel } from './portKernel/portKernelCheck.ts'; export type { LintPortKernelConfig, PortKernelCheckResult, PortKernelMode, ResolvedLintPortKernelConfig } from './portKernel/types.ts';
export { checkNoUnionStringWidening, NO_UNION_STRING_WIDENING_TAG } from './strictClosedParams/noUnionStringWidening.ts'; export { checkNoUntypedRecordParam, NO_UNTYPED_RECORD_PARAM_TAG } from './strictClosedParams/noUntypedRecordParam.ts';
export { checkNoWideStateString, NO_WIDE_STATE_STRING_TAG } from './strictClosedParams/noWideStateString.ts'; export { checkRequireClosedEnumGuard, REQUIRE_CLOSED_ENUM_GUARD_TAG } from './strictClosedParams/requireClosedEnumGuard.ts';
export { checkStrictClosedParams } from './strictClosedParams/strictClosedParamsCheck.ts'; export type { LintStrictClosedParamsConfig, ResolvedLintStrictClosedParamsConfig } from './strictClosedParams/types.ts';
export { checkWorkspaceSubpathExports, isWorkspaceExportsViolationKind, WORKSPACE_EXPORTS_VIOLATION_KIND, type WorkspaceSubpathExportsOptions, type WorkspaceSubpathExportsReport, type WorkspaceExportsViolationKind } from './workspaceExports/workspaceSubpathExportsCheck.ts';
export { MERMAID_CHECK_MODE, MERMAID_DIAGRAM_KIND, MERMAID_VIOLATION_CODE, isMermaidCheckMode, isMermaidDiagramKind, isMermaidViolationCode } from './mermaid/enums.ts'; export type { MermaidCheckMode, MermaidMobileSafeOptions, MermaidMobileSafeResult, MermaidViolation, MermaidViolationCode } from './mermaid/types.ts';
export { checkMermaidMobileSafe, checkMermaidMobileSafeInMarkdown } from './mermaid/mermaidMobileSafeCheck.ts';
export { DEFAULT_CONTENDED_SINGLETONS, detectContendedSingletonOverlaps, isContendedSingletonFile, type BranchDiffFiles, type ContendedSingletonOverlap } from './parallelConflicts/contendedSingletonCheck.ts';
export { UI_VERSION_SURFACE_MARKER, UI_VERSION_SURFACE_MODE, isUiVersionSurfaceMarker, isUiVersionSurfaceMode } from './uiVersionSurface/enums.ts'; export type { UiVersionSurfaceMarker, UiVersionSurfaceMode, UiVersionSurfaceOptions, UiVersionSurfaceResult } from './uiVersionSurface/types.ts';
export { UI_VERSION_SURFACE_STATUS, checkUiVersionSurface, isUiVersionSurfaceStatus } from './uiVersionSurface/uiVersionSurfaceCheck.ts'; export type { UiVersionSurfaceStatus } from './uiVersionSurface/uiVersionSurfaceCheck.ts';
export { DEPRECATION_CHECK_MODE, DEPRECATION_VIOLATION_CODE, isDeprecationCheckMode, isDeprecationViolationCode } from './deprecation/enums.ts'; export type { DeprecationCheckMode, DeprecationDisciplineOptions, DeprecationDisciplineResult, DeprecationViolation, DeprecationViolationCode } from './deprecation/types.ts'; export { checkDeprecationDiscipline } from './deprecation/deprecationDisciplineCheck.ts';
export { checkInlineUiCopy } from './uiCopy/inlineUiCopyCheck.ts'; export { checkCopyKeyTuples } from './uiCopy/copyKeyTupleCheck.ts'; export type { InlineUiCopyCheckResult, InlineUiCopyMode, LintInlineUiCopyConfig, ResolvedLintInlineUiCopyConfig } from './uiCopy/types.ts';
export { checkRepeatedConfigDefaults } from './configDefaults/configDefaultsCheck.ts'; export type { ConfigDefaultsCheckResult, ConfigDefaultsMode, LintConfigDefaultsConfig, ResolvedLintConfigDefaultsConfig } from './configDefaults/types.ts'; export { checkRegexDiscipline } from './regexDiscipline/regexDisciplineCheck.ts'; export type { LintRegexDisciplineConfig, RegexDisciplineCheckResult, RegexDisciplineMode, ResolvedLintRegexDisciplineConfig } from './regexDiscipline/types.ts'; export { LITERAL_CENSUS_CLASS, LITERAL_CENSUS_CLASSES, LITERAL_CLASS_REGISTRY, isLiteralCensusClass, type LiteralCensusClass, type LiteralCensusTier, type LiteralClassDescriptor } from './literalCensus/literalCensusEnums.ts'; export { LITERAL_CENSUS_FORMAT, isLiteralCensusFormat, type LiteralCensusFormat } from './literalCensus/literalCensusFormatEnums.ts'; export { classifyLiteralNode, collectFileLiterals, createEmptyClassCounts, sumClassCounts } from './literalCensus/literalCensusClassifier.ts'; export { runLiteralCensus } from './literalCensus/literalCensusScanner.ts'; export { formatLiteralCensusJson, formatLiteralCensusMarkdown } from './literalCensus/literalCensusFormatter.ts'; export type { ClassCountSummary, ClassifiedLiteralRecord, FileLiteralCensusResult, HighDensityFileEntry, LiteralCensusOptions, LiteralCensusReport, LiteralOccurrenceSample, RepeatedLiteralEntry, RepoLiteralCensusReport } from './literalCensus/types.ts';
