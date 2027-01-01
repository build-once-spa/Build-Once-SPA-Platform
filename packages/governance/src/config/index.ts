export { AUTHOR_RFC_SOURCE_CONFIG, AUTHOR_SIBLING_REPOS, AUTHOR_UI_DEPENDENCY_PATTERNS } from './defaults/authorOrgDefaults.ts';
export { DEFAULT_CHANGESET_POLICY, DEFAULT_PR_POLICY } from './defaults/changesetDefaults.ts';
export {
  DEFAULT_GRANULAR_IMPORTS_CONFIG,
  DEFAULT_MODULE_EXPORTS_CONFIG,
  DEFAULT_UNUSED_SYMBOLS_CONFIG,
  DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG,
} from './defaults/encapsulationDefaults.ts';
export {
  DEFAULT_AI_CONTEXT_CONFIG,
  DEFAULT_COVERAGE_THRESHOLDS,
  DEFAULT_DELIVERY_CONFIG,
  DEFAULT_DOC_BUDGET_CONFIG,
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_REPO_HYGIENE_CONFIG,
  DEFAULT_RFC_SOURCE_CONFIG,
  DEFAULT_TICKET_SYNC_POLICY,
  DEFAULT_WORK_LOG_CONFIG,
} from './defaults/governanceDefaults.ts';
export {
  DEFAULT_DEPENDENCY_DEPTH_CONFIG,
  DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS,
  DEFAULT_DIRECTORY_LANDING_READMES_CONFIG,
  DEFAULT_EMPTY_DIRS_CONFIG,
  DEFAULT_LINT_CONFIG,
  DEFAULT_PLACEMENT_CONFIG,
  DEFAULT_RUNTIME_ENGINES_CONFIG,
  DEFAULT_SIBLING_PATHS_CONFIG,
  DEFAULT_SPA_SRC_TOPOLOGY_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG, DEFAULT_STRUCTURE_CONFIG, DEFAULT_ZERO_DEP_SHARED_CONTRACTS_CONFIG,
} from './defaults/lintDefaults.ts';
export { isRuleBasis, RULE_BASIS, RULE_BASIS_PRESET_POLICY } from './defaults/ruleBasis.ts';
export type { RuleBasis } from './defaults/ruleBasis.ts';
export { CONFIG_FILE_CANDIDATES, defineGovernanceConfig, loadGovernanceConfig } from './loader.ts';
export type { LoadedGovernanceConfig } from './loader.ts';
export { mergeGovernanceConfig } from './merge/mergeConfig.ts';
export { GOVERNANCE_PRESET_NAMES, GOVERNANCE_PRESETS } from './merge/presets.ts';
export type {
  ChangesetPolicyConfig,
  ConditionalPrBodySectionConfig,
  ConventionalTitleConfig,
  DiffSizeBudgetConfig,
  OperationalChecklistDomain,
  OperationalChecklistPolicyConfig,
  PreviewTestingPolicyConfig,
  PrPolicyConfig,
  PublishSafetyConfig,
  StaleBaseBranchPolicyConfig,
  TicketLinkPolicyConfig,
  VisualEvidencePolicyConfig,
  VisualEvidenceSurfaceConfig,
} from './types/changesetPolicy.ts';
export type {
  AiContextInstallConfig,
  AiContextInstallDirectoryInput,
  AiContextInstallFileInput,
  AiContextInstallPointerInput,
  AiContextRuleDigestConfig,
  AiContextRulesConfig,
  ContextRulePatch,
  ContextRuleRecord,
  ContextRuleScope,
  ContextRuleTier,
  ResolvedAiContextInstallConfig,
  ResolvedAiContextRulesConfig,
} from './types/contextRulesAndInstall.ts';
export type {
  AiContextBundleConfig,
  AiContextCoverageConfig,
  AiContextDuplicatesConfig,
  AiContextHooksConfig,
  ContextAgentHookTargetConfig,
  ContextBundleSectionConfig,
  ContextCoverageArchiveConfig,
  ContextCoverageProvenanceConfig,
  ContextCoverageTasksConfig,
  ContextDuplicateIgnorePair,
  ContextGitHooksConfig,
} from './types/contextToolsAndVerify.ts';
export type { DependencyDepthMode, LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig } from './types/dependencyDepthPolicy.ts';
export type {
  LintGranularImportsConfig,
  LintModuleExportsConfig,
  LintUnusedSymbolsConfig,
  LintUpwardImportDepthConfig,
  ResolvedLintGranularImportsConfig,
  ResolvedLintModuleExportsConfig,
  ResolvedLintUnusedSymbolsConfig,
  ResolvedLintUpwardImportDepthConfig,
} from './types/encapsulationPolicy.ts';
export type {
  AiContextConfig,
  AiContextHandoffConfig,
  AiContextRfcConfig,
  AiContextTarget,
  AiContextTargetKind,
  CoverageConfig,
  GovernanceConfig,
  GovernancePresetName,
  LintBoundaryDirsConfig,
  LintConfig,
  ReadabilityConfig,
  RfcScoreConfig,
  WorkLogConfig,
  WorkLogSetting,
  WorkLogVerbosity,
} from './types/governance.ts';
export type {
  LintEmptyDirsConfig,
  LintPlacementConfig,
  LintPlacementMode,
  LintPlacementPackageMetadata,
  LintSiblingPathsConfig, LintStrictHygieneConfig, PackageEnvironmentKind, PackageLifecycleKind,
  ResolvedLintEmptyDirsConfig, ResolvedLintPlacementConfig, ResolvedLintSiblingPathsConfig,
  ResolvedLintStrictHygieneConfig, StrictHygieneMode,
} from './types/lintPolicy.ts';
export type {
  LintZeroDepSharedContractsConfig, ResolvedLintZeroDepSharedContractsConfig, ZeroDepSharedContractsMode,
} from '#lint/zeroDepContracts/types.ts';
export type {
  AtomicHydrationMode, LintAtomicHydrationConfig, ResolvedLintAtomicHydrationConfig,
} from '#lint/atomicHydration/types.ts';
export type { ClosedWorldEnumsMode, LintClosedWorldEnumsConfig, ResolvedLintClosedWorldEnumsConfig } from '#lint/closedWorldEnums/types.ts';
export type { ResolvedGovernanceConfig } from './types/resolved.ts';
export type { ResolvedWorkLogConfig } from './types/resolvedPolicies.ts';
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
} from './types/structurePolicy.ts';
export type {
  DriftAuditPolicyConfig,
  PriorityScoreConfig,
  ProjectBoardSyncConfig,
  RepoHygieneConfig,
  TicketSyncConfig,
} from './types/ticketSync.ts';
export type { DocBudgetConfig, RepoScaffoldsConfig } from '../scaffolds/types/scaffold.ts';
export type { DeliveryConfig, DeliveryVerificationConfig, VerificationFloor, VerificationTier } from '../tracker/types/verification.ts';
export { RULE_MODE, RULE_SEVERITY, isRuleMode, isRuleSeverity, type RuleMode, type RuleSeverity } from './ruleModeEnums.ts';
