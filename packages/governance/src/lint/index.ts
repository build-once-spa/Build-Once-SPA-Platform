export {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
  DEFAULT_STRUCTURE_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from '../config/defaults/index.ts';
export type {
  DependencyDepthMode,
  DirectoryLandingReadmeExemption,
  DirectoryLandingReadmesMode,
  EncapsulationCheckMode,
  EncapsulationCheckScope,
  LintDependencyDepthConfig,
  LintDirectoryLandingReadmesConfig,
  LintGranularImportsConfig,
  LintModuleExportsConfig,
  LintSpaSrcTopologyConfig,
  LintStrictHygieneConfig,
  LintStructureConfig,
  LintUnusedSymbolsConfig,
  LintUpwardImportDepthConfig,
  ResolvedLintDependencyDepthConfig,
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintGranularImportsConfig,
  ResolvedLintModuleExportsConfig,
  ResolvedLintSpaSrcTopologyConfig,
  ResolvedLintStrictHygieneConfig,
  ResolvedLintStructureConfig,
  ResolvedLintUnusedSymbolsConfig,
  ResolvedLintUpwardImportDepthConfig,
  StrictHygieneMode,
  StructureCheckMode,
} from '../config/types/index.ts';
export {
  analyzeWorkspaceDependencyDepth,
  checkWorkspaceDependencyDepth,
} from './dependencyDepthCheck.ts';
export type {
  WorkspaceDependencyDepthCheckResult,
  WorkspaceDependencyDepthReport,
  WorkspacePackageDepthMetric,
} from './dependencyDepthCheck.ts';
export {
  formatDependencyDepthMarkdown,
  formatDependencyDepthTable,
} from './dependencyDepth/index.ts';
export { checkDomainTypeModuleFile, checkTypeBarrelReExports } from './domainTypesCheck.ts';
export {
  checkDirectoryLandingReadmes,
  resolveDirectoryLandingReadmesMode,
} from './v250/index.ts';
export type { SpaImportBoundaryOptions } from './v250/index.ts';
export { checkEmptyDirectories, DEFAULT_EMPTY_DIRS_CONFIG } from './emptyDirCheck.ts';
export type {
  EmptyDirectoryViolation,
  LintEmptyDirsConfig,
  ResolvedLintEmptyDirsConfig,
} from './emptyDirCheck.ts';
export { checkSemanticReadability } from './readability/index.ts';
export { checkRuntimeVersionFloor, checkWorkflowHygiene } from './repoStaticChecks.ts';
export { runRfcLint } from './rfcLint.ts';
export type { RfcLintOptions, RfcLintReport } from './rfcLint.ts';
export { checkSiblingRepoPaths, DEFAULT_SIBLING_PATHS_CONFIG } from './siblingPathCheck.ts';
export type {
  LintSiblingPathsConfig,
  ResolvedLintSiblingPathsConfig,
  SiblingPathViolation,
} from './siblingPathCheck.ts';
export { checkStrictHygiene } from './strictHygieneChecks.ts';
export type { StrictHygieneFileInput } from './strictHygieneChecks.ts';
export { checkRepoStructure, countExportedClasses } from './structureCheck.ts';
export type { FileStructureMetric } from './structureCheck.ts';
export { checkSpaSrcTopology } from './spaTopologyCheck.ts';
export type { SpaTopologyCheckOptions } from './spaTopologyCheck.ts';
export { checkStrictTsConfig } from './tsconfigCheck.ts';
export {
  auditUnstartedAutoAssignedIssues,
  checkAssignAtStartTemplates,
  checkClickableReferences,
  checkCompositionRootDefaults,
  checkExplicitMergeQueueArtifacts,
  checkLivingPackageDocsSync,
  checkLivingVisualDocs,
  checkMirroredUnitTests,
  checkSubpathAbsoluteImports,
  runV249StructureChecks,
} from './v249/index.ts';
export type {
  AssignedIssueRecord,
  AssignmentDriftReport,
  ClickableReferenceOptions,
  CompositionRootCheckOptions,
  ExplicitMergeQueueOptions,
  LivingDocsSyncOptions,
  MirroredTestsConfig,
  SubpathImportsCheckOptions,
  VisualDocsCheckOptions,
  VisualManifestEntry,
} from './v249/index.ts';
export {
  buildWorkspacePackageMap,
  checkModuleExports,
  checkUnusedExports,
  checkUnusedImports,
  checkUnusedImportsInFile,
  checkUpwardImportDepth,
  collectDeclaredExports,
  collectPackageEntrypoints,
  countModuleExports,
  resolveImportSpecifier,
  resolveNewlyAddedTsFiles,
  resolveTargetTsFiles,
  runEncapsulationChecks,
} from './encapsulation/index.ts';
export type {
  DeclaredExportSymbol,
  ModuleExportCounts,
  WorkspacePackageEntry,
} from './encapsulation/index.ts';
export {
  checkNamespaceAndReexportInFile,
  checkPreferSubpathInFile,
  checkSelfBarrelImportsInFile,
  checkStrictTypeOnlyImportsInFile,
  collectExportedSymbolsFromEntry,
  createSubpathLookupCache,
  getPackageSubpathIndex,
  GRANULAR_CHECK_TAGS,
  GRANULAR_RULE_ID,
  lookupUniqueSubpathForSymbol,
  runGranularImportsChecks,
} from './granularImports/index.ts';
export type {
  PackageSubpathIndex,
  SubpathLookupCache,
} from './granularImports/index.ts';
export { checkWorkflowStageDag } from './workflowDagCheck.ts';
