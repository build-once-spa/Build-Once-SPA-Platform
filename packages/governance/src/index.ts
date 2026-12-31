export { DEFAULT_WAIVERS_PATH, DEFAULT_WAIVER_MAX_DAYS, applyWaiversToScoreFindings, filterSuppressedFindings, formatWaiverRegistrySummary, isWaiverMatchingTarget, loadWaiverRegistry } from './waivers/index.ts';
export type { WaiverEntry, WaiverLoadOptions, WaiverRegistryResult, WaiverTelemetry, WaiverValidationError, WaiverValidationErrorCode } from './waivers/index.ts';
export { runAuditRules, DEFAULT_AUDIT_MANIFEST_PATH, DEFAULT_AUDIT_RULES_THRESHOLDS, DEFAULT_AUDIT_WAIVERS_PATH, detectOverlapClusters, extractRuleKeywords, loadWaiverHotspots, buildHumanGuardedProposal, countWords, formatAuditRulesMarkdown, type AuditRulesCounts, type AuditRulesOptions, type AuditRulesReport, type AuditRulesThresholds, type AuditTriggerResult, type HumanGuardedChangesetProposal, type OverlapCluster, type ProposedRuleConsolidation, type ProposedRuleTrim, type WaiverHotspot } from './auditRules/index.ts';
export { CHANGESET_COMMENT_MARKER, renderChangesetPreviewComment, evaluateChangeset, createGitHubChangesetAdapter, createGitLabChangesetAdapter, createLocalGitChangesetAdapter, createChangeSubmissionPort } from './changeset/index.ts';
export type { RenderChangesetCommentInput, ChangesetFileDiff, ChangesetFinding, ChangesetFindingCode, ChangesetInput, ChangesetProviderAdapter, ChangesetProviderKind, ChangesetRef, ChangesetReport, GitHubChangesetAdapterOptions, GitLabChangesetAdapterOptions, GitRunner, LocalGitChangesetAdapterOptions, ChangeSubmissionInput, ChangeSubmissionPort, ChangeSubmissionValidationResult, StaleBaseBranchMetrics } from './changeset/index.ts';
export { GOVERNANCE_CLI_USAGE, createGovFailure, createGovSuccess } from './cli/core/responses.ts';
export { createGovernanceServices, dispatchGovernanceCli, parseGovernanceFlags } from './cli/core/router.ts';
export type { GovernanceCliEvent, GovernanceCliFlags, GovernanceCliResponse, GovernanceCliResponseBody, GovernanceCliServices } from './cli/core/types.ts';
export {
  DEFAULT_CHANGESET_POLICY, DEFAULT_PR_POLICY, DEFAULT_GRANULAR_IMPORTS_CONFIG, DEFAULT_MODULE_EXPORTS_CONFIG, DEFAULT_UNUSED_SYMBOLS_CONFIG, DEFAULT_UPWARD_IMPORT_DEPTH_CONFIG, DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_COVERAGE_THRESHOLDS, DEFAULT_DELIVERY_CONFIG, DEFAULT_DOC_BUDGET_CONFIG, DEFAULT_GOVERNANCE_CONFIG, DEFAULT_REPO_HYGIENE_CONFIG,
  DEFAULT_RFC_SOURCE_CONFIG, DEFAULT_TICKET_SYNC_POLICY, DEFAULT_WORK_LOG_CONFIG, DEFAULT_DEPENDENCY_DEPTH_CONFIG, DEFAULT_DIRECTORY_LANDING_README_EXCLUDE_DIRS, DEFAULT_DIRECTORY_LANDING_README_INCLUDE_DIRS, DEFAULT_DIRECTORY_LANDING_READMES_CONFIG, DEFAULT_EMPTY_DIRS_CONFIG, DEFAULT_LINT_CONFIG, DEFAULT_PLACEMENT_CONFIG, DEFAULT_RUNTIME_ENGINES_CONFIG,
  DEFAULT_SIBLING_PATHS_CONFIG, DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, DEFAULT_STRICT_HYGIENE_CONFIG, DEFAULT_STRUCTURE_CONFIG, CONFIG_FILE_CANDIDATES, defineGovernanceConfig, loadGovernanceConfig, mergeGovernanceConfig, GOVERNANCE_PRESETS,
} from './config/index.ts';
export type {
  LoadedGovernanceConfig, ChangesetPolicyConfig, ConditionalPrBodySectionConfig, ConventionalTitleConfig, DiffSizeBudgetConfig, OperationalChecklistDomain, OperationalChecklistPolicyConfig, PreviewTestingPolicyConfig, PrPolicyConfig, PublishSafetyConfig, StaleBaseBranchPolicyConfig, TicketLinkPolicyConfig, VisualEvidencePolicyConfig, VisualEvidenceSurfaceConfig,
  AiContextInstallConfig, AiContextInstallDirectoryInput, AiContextInstallFileInput, AiContextInstallPointerInput, AiContextRuleDigestConfig, AiContextRulesConfig, ContextRulePatch, ContextRuleRecord, ContextRuleScope, ContextRuleTier, ResolvedAiContextInstallConfig, ResolvedAiContextRulesConfig, AiContextBundleConfig, AiContextCoverageConfig,
  AiContextDuplicatesConfig, AiContextHooksConfig, ContextAgentHookTargetConfig, ContextBundleSectionConfig, ContextCoverageArchiveConfig, ContextCoverageProvenanceConfig, ContextCoverageTasksConfig, ContextDuplicateIgnorePair, ContextGitHooksConfig, DependencyDepthMode, LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig,
  LintGranularImportsConfig, LintModuleExportsConfig, LintUnusedSymbolsConfig, LintUpwardImportDepthConfig, ResolvedLintGranularImportsConfig, ResolvedLintModuleExportsConfig, ResolvedLintUnusedSymbolsConfig, ResolvedLintUpwardImportDepthConfig, AiContextConfig, AiContextHandoffConfig, AiContextRfcConfig, AiContextTarget, AiContextTargetKind,
  CoverageConfig, GovernanceConfig, GovernancePresetName, LintBoundaryDirsConfig, LintConfig, ReadabilityConfig, RfcScoreConfig, WorkLogConfig, WorkLogSetting, WorkLogVerbosity, LintEmptyDirsConfig, LintPlacementConfig, LintPlacementMode, LintPlacementPackageMetadata, LintSiblingPathsConfig, LintStrictHygieneConfig, PackageEnvironmentKind,
  PackageLifecycleKind, ResolvedLintEmptyDirsConfig, ResolvedLintPlacementConfig, ResolvedLintSiblingPathsConfig, ResolvedLintStrictHygieneConfig, StrictHygieneMode, ResolvedGovernanceConfig, ResolvedWorkLogConfig, DirectoryLandingReadmeExemption, DirectoryLandingReadmesMode, LintDirectoryLandingReadmesConfig, LintSpaSrcTopologyConfig, LintStructureConfig,
  ResolvedLintDirectoryLandingReadmesConfig, ResolvedLintSpaSrcTopologyConfig, ResolvedLintStructureConfig, ResolvedRuntimeEnginesPolicyConfig, RuntimeEnginesPolicyConfig, StructureCheckMode, DriftAuditPolicyConfig, PriorityScoreConfig, ProjectBoardSyncConfig, RepoHygieneConfig, TicketSyncConfig, DocBudgetConfig, RepoScaffoldsConfig, DeliveryConfig,
  DeliveryVerificationConfig, VerificationFloor, VerificationTier,
} from './config/index.ts';
export {
  compileBaseContextFromManifest, compactHandoffLedger, checkContext, scanAbsolutePaths, scanHandTypedPins, scanSecrets, scanStaleEnvFacts, HANDOFF_SECTIONS, buildHandoff, parseHandoffNotes, writeHandoff, defaultHandoffProbe, initContext, checkRfcPinConsistency, pinFromManifest, resolveRfcPin, GENERATED_HEADER, PIN_COMMENT, renderContextBody, renderForKind, renderTargets, buildContextReport,
  formatContextReport, loadContextSources, loadExtendedContextSources, parseEnvironmentFacts, parseModuleDescription, syncContext, applyContextInstallPlan, computeContextInstallDrift, CONTEXT_HARNESS_INSTALL_TARGETS, CONTEXT_REGISTRY_INSTALL_TARGET, resolveHarnessInstallTarget, resolveRegistryInstallPath, resolveContextRule, evaluateRuleRegistry,
  renderRuleDigest, ContextBundleError, buildContextBundle, writeContextBundle, evaluateContextCoverage, formatContextCoverageReport, analyzeContextDuplicates, formatContextDuplicateReport, formatContextHooksReport, validateContextHooks,
} from './context/index.ts';
export type {
  CompileBaseContextOptions, CompileBaseContextResult, RfcManifestInput, RfcManifestRuleInput, CompactHandoffResult, ContextCheckInput, ContextCheckResult, HandoffPr, HandoffProbe, ContextInitAction, ManifestLoader, ContextLayerRow, ContextReport, LoadedContextSources, ContextSyncEntry, ContextSyncResult, ContextHarnessInstallTarget, ContextInstallApplyResult, ContextInstallDirectorySpec, ContextInstallDrift, ContextInstallDriftKind, ContextInstallFileSpec,
  ContextInstallPlan, ContextInstallPointerSpec, ContextInstallReport, ContextInstallRoots, ContextRuleResolveOutcome, ContextRuleResolveRequest, ContextBundleEntry, ContextBundleErrorCode, ContextBundleResult, ContextBundleSettings, ContextBundleWriteResult, ContextCoverageReport, ContextCoverageSettings, ContextDuplicateItem, ContextDuplicatePair,
  ContextDuplicateReport, ContextDuplicatesSettings, ContextHooksOptions, ContextHooksReport, ContextHooksSettings, AiContextSettings, ContextFinding, ContextFindingCode, ContextFindingSeverity, ContextModule, ContextRuleRegistry, ContextRuleRegistryEvaluation, ContextRuleRegistrySource, ContextSources, EnvironmentFact, RenderedTarget, RfcPin,
} from './context/index.ts';
export { runCoverageGate } from './coverage-gate/coverageGate.ts'; export { runCoverageGateAsync } from './coverage-gate/pooledCoverageGate.ts';
export type { CoverageGateOptions, CoverageGateReport } from './coverage-gate/coverageGate.ts';
export { expandSimpleGlob, parseCoverageTotals } from './coverage-gate/coverageHelpers.ts'; export type { ParsedCoverageTotals } from './coverage-gate/coverageHelpers.ts';
export { auditCoverageScope } from './coverage-gate/coverageScopeAudit.ts'; export type { CoverageScopeAuditOptions, CoverageScopeAuditResult } from './coverage-gate/coverageScopeAudit.ts';
export { HANDOFF_ARTIFACT_TEMPLATE, validateHandoffArtifacts, checkHandoffFreshness, renderHandoffArtifactTemplate } from './handoff/index.ts';
export type { HandoffFreshnessOptions, HandoffFreshnessReport, HandoffFreshnessStatus, HandoffArtifactCheckSummary, HandoffArtifactGateOptions, HandoffArtifactGateResult, HandoffArtifactRequirement, GateSeverity, HandoffGateFinding } from './handoff/index.ts';
export {
  DEFAULT_FUNCTIONS_CONFIG, analyzeWorkspaceDependencyDepth, checkWorkspaceDependencyDepth, formatDependencyDepthMarkdown, formatDependencyDepthTable, checkDomainTypeModuleFile, checkTypeBarrelReExports, checkDirectoryLandingReadmes, resolveDirectoryLandingReadmesMode, checkEmptyDirectories, checkSemanticReadability, checkRuntimeVersionFloor,
  checkWorkflowHygiene, checkWorkflowHygieneWarnings, runRfcLint, checkSiblingRepoPaths, checkStrictHygiene, checkRepoStructure, countExportedClasses, checkSpaSrcTopology, checkStrictTsConfig, auditUnstartedAutoAssignedIssues, checkAssignAtStartTemplates, checkCompositionRootDefaults, checkLivingPackageDocsSync, checkMirroredUnitTests, checkClickableReferences,
  checkExplicitMergeQueueArtifacts, checkSubpathAbsoluteImports, runV249StructureChecks, checkLivingVisualDocs, runEncapsulationChecks, checkModuleExports, countModuleExports, resolveNewlyAddedTsFiles, resolveTargetTsFiles, buildWorkspacePackageMap, collectPackageEntrypoints, resolveImportSpecifier, checkUnusedExports, collectDeclaredExports,
  checkUnusedImports, checkUnusedImportsInFile, checkUpwardImportDepth, GRANULAR_CHECK_TAGS, GRANULAR_RULE_ID, runGranularImportsChecks, checkNamespaceAndReexportInFile, checkPreferSubpathInFile, checkSelfBarrelImportsInFile, checkStrictTypeOnlyImportsInFile, collectExportedSymbolsFromEntry, createSubpathLookupCache, getPackageSubpathIndex,
  lookupUniqueSubpathForSymbol, checkWorkflowStageDag, checkPackageMetadataHygiene, checkRuntimeEngines, classifyPackageRuntime, checkPreferArrowFunctions, resolveArrowStrictnessTiers, checkDependencyGravity, checkDisconnectedIslands, checkGenericBuckets, checkLifecycleBoundaries, discoverPlacementPackages, findOwningPlacementPackage,
  isExemptPlacementPath, runPlacementChecks, checkSkillDomainAffinity, checkTotalCoupledRegistries, checkUncoupledPairedRegistries, checkSilentFallbackResolvers, checkClosedWorldDispatch, UnknownRegistryKeyError, assertSpanCoverage, checkSpanCoverage, checkOrphanDeferredModules, ORPHAN_DEFERRED_DEFAULTS, ORPHAN_DEFERRED_MODE, ORPHAN_DEFERRED_RULE_ID, isOrphanDeferredMode,
  MERMAID_CHECK_MODE, MERMAID_VIOLATION_CODE, checkMermaidMobileSafe, checkMermaidMobileSafeInMarkdown, isMermaidCheckMode, isMermaidViolationCode, UI_VERSION_SURFACE_MARKER, UI_VERSION_SURFACE_MODE, UI_VERSION_SURFACE_STATUS, checkUiVersionSurface, isUiVersionSurfaceMarker, isUiVersionSurfaceMode, isUiVersionSurfaceStatus, } from './lint/index.ts';
export type {
  EncapsulationCheckMode, EncapsulationCheckScope, LintFunctionCasesConfig, LintFunctionsConfig, ResolvedLintFunctionCasesConfig, ResolvedLintFunctionsConfig, WorkspaceDependencyDepthCheckResult, WorkspaceDependencyDepthReport, WorkspacePackageDepthMetric, SpaImportBoundaryOptions, EmptyDirectoryViolation, RfcLintOptions, RfcLintReport,
  SiblingPathViolation, StrictHygieneFileInput, FileStructureMetric, SpaTopologyCheckOptions, AssignedIssueRecord, AssignmentDriftReport, CompositionRootCheckOptions, LivingDocsSyncOptions, MirroredTestsConfig, ClickableReferenceOptions, ExplicitMergeQueueOptions, SubpathImportsCheckOptions, VisualDocsCheckOptions, VisualManifestEntry, ModuleExportCounts,
  WorkspacePackageEntry, DeclaredExportSymbol, PackageSubpathIndex, SubpathLookupCache, PackageRuntimeClass, PackageRuntimeClassification, ArrowEnforcementTier, PlacementCheckResult, PlacementPackageContext,
  LintTotalCoupledRegistriesConfig, ResolvedLintTotalCoupledRegistriesConfig, TotalCoupledRegistriesCheckResult, TotalCoupledRegistriesMode, GovernanceSpanCoverageMismatch, GovernanceSpanCoverageResult, LintOrphanDeferredConfig, OrphanDeferredCheckResult, OrphanDeferredMode, ResolvedLintOrphanDeferredConfig,
  MermaidCheckMode, MermaidMobileSafeOptions, MermaidMobileSafeResult, MermaidViolation, MermaidViolationCode, UiVersionSurfaceMarker, UiVersionSurfaceMode, UiVersionSurfaceOptions, UiVersionSurfaceResult, UiVersionSurfaceStatus, } from './lint/index.ts';
export { handleGovMcpMessage } from './mcp/govMcpServer.ts';
export type { GovMcpDispatcher, JsonRpcRequest, JsonRpcResponse } from './mcp/govMcpServer.ts';
export { GOV_MCP_TASK_CLASSES, GOV_MCP_TOOLS, isGovMcpTaskClass, listGovMcpToolsForTaskClass, measureGovMcpSchemaBudget } from './mcp/govMcpTools.ts';
export type { GovMcpTaskClass, GovMcpToolSchema } from './mcp/govMcpTools.ts';
export { formatParallelReport, runParallelTasks, resolveParallelTasks } from './parallel/index.ts';
export type { ParallelRunReport, ParallelRunnerOptions, ParallelTaskKind, ParallelTaskResult, ResolvedParallelTask } from './parallel/index.ts';
export { loadExternalSarifFiles, parseExternalSarif, parseSarifToNormalizedDiagnostics } from './polyglot/sarifIngest.ts';
export { POLYGLOT_COVERAGE_FORMAT, POLYGLOT_LINTER_KIND, isPolyglotCoverageFormat, isPolyglotLinterKind } from './polyglot/ingest/ingestRegistries.ts';
export { POLYGLOT_DIAGNOSTIC_SEVERITY, diagnosticsToRfcScoreFindings } from './polyglot/ingest/diagnosticsBridge.ts'; export { parseCoverageAdapterInput, parseLinterAdapterInput } from './polyglot/ingest/ingestSpecs.ts';
export type { CoverageAdapterInput, LinterAdapterInput, NormalizedCoverageFileMetrics, NormalizedCoverageReport, NormalizedDiagnostic, PolyglotCoverageFormat, PolyglotDiagnosticSeverity, PolyglotLinterKind } from './polyglot/ingest/types.ts';
export { evaluatePolyglotCoverageGate, loadPolyglotCoverage, parsePolyglotCoverage } from './polyglot/ingest/coverageLoader.ts'; export { parseCoberturaXml } from './polyglot/ingest/coberturaParser.ts'; export { parseJacocoXml } from './polyglot/ingest/jacocoParser.ts'; export { parseLcovCoverage } from './polyglot/ingest/lcovParser.ts';
export { parseGoVetOutput } from './polyglot/ingest/goVetParser.ts'; export { loadNativeLinterFindings, parseNativeLinterOutput, parseRuffOutput, parseSpotBugsOutput } from './polyglot/ingest/linterAdapters.ts';
export type {
  CppRuntime, CSharpAspNetRuntime, JavaScriptRuntime, PolyglotEvaluationResult, PolyglotFileInput, PolyglotTypingRule, PythonRuntime, ResolvedFileTypingStrictness, ResolvedTargetSpec, SarifIngestOptions, TargetLanguage, TargetRuntime, TargetSpec, TypeScriptRuntime, TypingStrictnessAlias, TypingStrictnessInput, TypingTopologySpec, TypingZoneRule,
} from './polyglot/types.ts';
export { DEFAULT_TARGET_RUNTIME_BY_LANGUAGE, POLYGLOT_TYPING_RULES, SUPPORTED_RUNTIMES_BY_LANGUAGE, isSupportedRuntimeForLanguage, resolveTargetSpec } from './polyglot/typingRules.ts';
export { evaluatePolyglotTyping, normalizeTypingLevel, parseTypingStrictnessFlag, resolveFileTypingStrictness } from './polyglot/typingTopology.ts';
export { resolveConditionalBodySections, renderConditionalBodySectionsMarkdown, validateConditionalBodySections } from './pr/conditionalBodySections.ts';
export type { ConditionalBodySectionInput } from './pr/conditionalBodySections.ts';
export { buildDiffSizeRemediation, formatDiffSizeGuidance } from './pr/diffRemediation.ts';
export type { DiffRemediationOption, DiffSizeRemediation, DiffSplitPlanHint } from './pr/diffRemediation.ts';
export { redactMatchedSecret, scanPatchForbiddenContent } from './pr/forbiddenContentScanner.ts';
export { UNIVERSAL_FLOOR_ITEMS, renderOperationalChecklistMarkdown, resolveOperationalChecklist, validateOperationalChecklist } from './pr/operationalChecklist.ts';
export type { OperationalChecklistFinding, OperationalChecklistItem, OperationalChecklistValidationResult, ResolvedOperationalChecklist } from './pr/operationalChecklist.ts';
export { PR_COMMENT_MARKER, REQUIRED_PR_TEMPLATE_SECTIONS, checkRepoQualityContract, renderPrPreviewComment, validatePrTemplateContent } from './pr/prContract.ts';
export type { PrTemplateValidationResult, RenderPrCommentInput, RepoQualityContractOptions, RepoQualityContractResult } from './pr/prContract.ts';
export { syncChangesetPreview } from './pr/previewSync.ts';
export type { SyncChangesetPreviewOptions, SyncChangesetPreviewResult, SyncPreviewTarget } from './pr/previewSync.ts';
export { DEFAULT_PREVIEW_CLIENT_GLOBS, DEFAULT_PREVIEW_EXCLUDE_GLOBS, evaluatePreviewTesting, injectPreviewUrlIntoBody } from './pr/previewTestingCheck.ts'; export type { InjectPreviewUrlResult, PreviewTestingFinding, PreviewTestingInput } from './pr/previewTestingCheck.ts';
export { evaluatePullRequest, extractClosingTicketRefs } from './pr/prGate.ts';
export type { PrChangedFileInput, PrGateFinding, PrGateInput, PrGateReport } from './pr/prGate.ts';
export { evaluateVisualEvidence } from './pr/visualEvidenceCheck.ts'; export type { VisualEvidenceFinding, VisualEvidenceInput } from './pr/visualEvidenceCheck.ts';
export { DEFAULT_STALE_BASE_BRANCH_POLICY, STALE_BASE_CLI_COMMAND, STALE_BASE_CLI_FLAG, STALE_BASE_DEFAULT_REFS, STALE_BASE_FINDING_CODE, STALE_BASE_HTTP_STATUS, STALE_BASE_MODE, STALE_BASE_VALIDATOR_ID, evaluateStaleBaseBranch, isStaleBaseMode, probeLocalBaseFreshness, CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS, CI_COMPLETENESS_CLI_COMMAND, CI_COMPLETENESS_CLI_FLAG, CI_COMPLETENESS_STATE, CI_COMPLETENESS_VALIDATOR_ID, evaluateCiCompleteness, isCheckRunConclusion, isCheckRunStatus, isCiCompletenessState } from './pr/index.ts';
export type { ProbeLocalBaseFreshnessOptions, ResolvedStaleBaseBranchPolicy, StaleBaseMode, CheckRunConclusion, CheckRunStatus, CiCompletenessInput, CiCompletenessReport, CiCompletenessState, ObservedCheckRun } from './pr/index.ts';
export { detectDependencyCycles } from './rfc/rfcCycleCheck.ts';
export type { DependencyCycleFinding } from './rfc/rfcCycleCheck.ts';
export { FALLBACK_RFC_MANIFEST, isFloatingGitRef, loadRfcManifest } from './rfc/rfcManifestLoader.ts';
export type { LoadedRfcManifest } from './rfc/rfcManifestLoader.ts';
export { validateProductSpecContract, INLINE_EXAMPLE_MAX_DISTANCE_LINES, RFC_INLINE_LINKS_MODE, RFC_INLINE_LINK_VIOLATION_CODE, checkRfcInlineLinks, checkRfcInlineLinksInContent, isRfcInlineLinkViolationCode, isRfcInlineLinksMode } from './rfc/index.ts';
export type { ProductSpecCheckOptions, ProductSpecCheckResult, ProductSpecViolation, RfcInlineLinkViolation, RfcInlineLinkViolationCode, RfcInlineLinksFileInput, RfcInlineLinksMode, RfcInlineLinksOptions, RfcInlineLinksResult } from './rfc/index.ts';
export { auditRfcRuleReferences, formatRfcRuleMigrationMarkdown } from './rfc/rfcReferenceAudit.ts';
export { auditMechanicalRuleCoverage, formatMechanicalCoverageReport, type MechanicalCoverageAuditReport, type UncoveredMechanicalRule } from './rfc/mechanicalCoverageAudit.ts';
export { REGISTERED_AST_RULE_KEYS } from './rfc/rfcRuleMatcher.ts';
export { classifyAstViolation, collectComplianceFiles, evaluateNonAstRuleOnFile, matchesGlobPatterns, parseViolationLocation } from './rfc/rfcRuleEvaluator.ts';
export { buildRfcRuleMigrationMap, diffRfcManifests, resolveRfcRuleId, validateRfcRuleLifecycle } from './rfc/rfcRuleLifecycle.ts';
export { runRfcAiAdvisory } from './rfc/score/rfcAiAdvisory.ts';
export type { RfcAiAdvisoryResult } from './rfc/score/rfcAiAdvisory.ts';
export { runRfcScore } from './rfc/score/rfcScoreEngine.ts';
export { RFC_SCORE_COMMENT_MARKER, formatRfcScoreMarkdown, formatRfcScoreSarif } from './rfc/score/rfcScoreFormatters.ts';
export { evaluateProductSpecFindings } from './rfc/score/rfcScoreMetrics.ts';
export type { RfcManifestDiff, RfcRuleAlias, RfcRuleDeprecation, RfcRuleFieldChange, RfcRuleLifecycle, RfcRuleLifecycleValidation, RfcRuleMigrationEntry, RfcRuleReferenceAudit, RfcRuleReferenceFinding, RfcRuleResolution } from './rfc/types/lifecycle.ts';
export type { RfcBreakdownEntry, RfcFetchLike, RfcManifest, RfcManifestThresholds, RfcRuleEngine, RfcRuleSpec, RfcRuleTier, RfcScoreFinding, RfcScoreOptions, RfcScoreReport, RfcScoreStatus } from './rfc/types/score.ts';
export { renderBuildOnceDeliveryWorkflow } from './scaffolds/buildOnceDeliveryWorkflow.ts';
export { renderGoodhartAuditWorkflow, type RepoGoodhartAuditScaffoldConfig } from './scaffolds/goodhartAuditWorkflow.ts';
export { countMarkdownWords, evaluateDocBudget } from './scaffolds/docBudget.ts'; export { renderPreviewCleanupWorkflow, validatePreviewCleanupConcurrency } from './scaffolds/previewCleanupWorkflow.ts';
export { renderPrFastGatesWorkflow } from './scaffolds/prFastGatesWorkflow.ts'; export { renderPrPolicyWorkflow } from './scaffolds/prPolicyWorkflow.ts'; export { renderPrTemplate } from './scaffolds/prTemplate.ts';
export { renderPrePushHook } from './scaffolds/prePushHook.ts';
export { checkRepoScaffolds, planRepoScaffolds, syncRepoScaffolds } from './scaffolds/repoSync.ts';
export { renderNpmPublishWorkflow, renderRfcComplianceWorkflow } from './scaffolds/rfcAndPublishWorkflows.ts';
export type { RepoBuildOnceDeliveryScaffoldConfig, RepoBuildOnceFirebaseTarget, RepoBuildOncePagesTarget, RepoNpmPublishScaffoldConfig, RepoPrFastGatesScaffoldConfig, RepoPrPolicyScaffoldConfig, RepoRfcComplianceScaffoldConfig } from './scaffolds/types/delivery.ts';
export type { DocBudgetReport, DocBudgetViolation, PlannedScaffoldFile, RepoMergeGateScaffoldConfig, RepoPrePushHookScaffoldConfig, RepoPreviewCleanupScaffoldConfig, RepoPrTemplateScaffoldConfig, RepoScaffoldCheckReport, RepoScaffoldSyncReport, RepoTicketSyncScaffoldConfig, RepoVerifyWorkflowScaffoldConfig, RepoWorkflowsScaffoldConfig, ScaffoldDriftItem } from './scaffolds/types/scaffold.ts';
export { renderVerifyWorkflow } from './scaffolds/verifyWorkflow.ts'; export { renderMergeGateWorkflow, renderTicketSyncWorkflow } from './scaffolds/workflows.ts';
export {
  createGitHubTrackerAdapter, createGitHubAppJwt, createGitHubAppTokenProvider, normalizePrivateKeyPem, createGitHubTaskTrackerAdapter, adfToText, isJiraClosedStatus, textToAdf, createJiraTaskTrackerAdapter, defaultGhSecretSetter, findLatestPemFile, getDefaultKeyVaultDir, setupGitHubAppSecrets, auditRepoHygiene, formatRepoHygieneMarkdown, auditTicketDrift,
  formatDriftAuditMarkdown, applyGitHubParentDeliveryMutation, computeParentDeliveryRollup, renderParentRollupComment, rollupDeliveryStateToEvent, syncParentIssue, reconcileRepositoryTicketsAndBoards, DEFAULT_DELIVERY_STATUS_MAPPING, planDeliveryParity, resolveBoardSyncPolicy, formatDeliveryParityMarkdown, reconcileDeliveryParity,
  resolveProjectBoardTokens, DELIVERY_STATE_TO_PROJECT_STATUS, syncIssueProjectV2Status, reconcileProjectV2BoardsById, upsertIssuesToProjectBoards, createBoardGraphQlContext, DEFAULT_BOARD_UPSERT_OWNERS, discoverRepositories, formatScopeDiagnostic, runBoardGraphQl, applyClosedIssueDeliveryTransition, resolveClosingPullRequestsForIssue,
  discoverDeliveryIssuesForGithub, DELIVERY_EVENTS, DELIVERY_LABEL_SPECS, DELIVERY_STATES, computeDeliveryTransition, extractDeliveryIssueNumbers, resolveCurrentDeliveryState, applyDeliveryTransitionToGithub, isTieredLedgerActive, resolveVerificationLedgerUpdate, DEFAULT_VERIFICATION_LEDGER_MARKER, VERIFICATION_FLOORS, VERIFICATION_STAGES,
  VERIFICATION_TIERS, VERIFICATION_TIER_RANK, evaluateVerificationFloor, formatVerificationBoardOption, isVerificationFloor, isVerificationStage, isVerificationTier, parseVerificationLedgerComment, requiredTiersForFloor, serializeVerificationLedgerComment, upsertVerificationRecord, applyWorkItemDeliveryTransitions, extractDeliveryWorkItemRefs,
  formatWorkItemRef, parseWorkItemRef, syncParentWorkItem, reconcilePriorityScore, formatPriorityScoreMarkdown, DEFAULT_PRIORITY_SCORE_POLICY, computePriorityScore, orderByPriorityScore, resolvePriorityScorePolicy, DEFAULT_REPO_PROJECT_RULES, resolveRequiredProjectMemberships, DEFAULT_TASK_SOFT_CAP_POLICY, evaluateTaskSizingCalibration,
  evaluateTaskSoftCap, DEFAULT_TICKET_BODY_SECTIONS, DEFAULT_TICKET_LABEL_PREFIXES, validateTicketCreation,
} from './tracker/index.ts';
export type {
  GitHubTrackerAdapterOptions, GitHubAppAuthOptions, GitHubTokenProvider, JiraStatusShape, JiraTaskTrackerAdapterOptions, GitHubSecretSetter, SecretTarget, SetupGitHubAppSecretsOptions, SetupGitHubAppSecretsResult, AuditRepoHygieneOptions, RepoHygieneAuditReport, RepoHygieneRecord, ChildDeliverySummary, ParentRollupDecision, ParentRollupMutationAuth,
  ReconcileBoardsOptions, ReconcileBoardsReport, BoardParityMode, DeliveryParityPlan, ResolvedBoardSyncPolicy, DeliveryParityDrift, DeliveryParityDriftKind, ReconcileDeliveryParityOptions, ReconcileDeliveryParityReport, SyncIssueProjectV2StatusOptions, SyncIssueProjectV2StatusResult, ReconcileProjectV2BoardsOptions, ReconcileProjectV2BoardsResult,
  SingleIssueBoardFilter, BoardGraphQlContext, BoardUpsertItemRecord, BoardUpsertOptions, BoardUpsertReport, DiscoverRepositoriesOptions, IssueStateFilter, RepoDiscoveryReport, ApplyClosedIssueDeliveryOptions, ApplyClosedIssueDeliveryResult, ClosingPullRequestRef, ResolveClosingPullRequestsOptions, ResolveClosingPullRequestsResult,
  DiscoverDeliveryIssuesOptions, LedgerCommentEntry, ResolvedLedgerUpdate, TieredVerificationContext, PriorityScoreComputation, PriorityScoreMode, PriorityScoreOrderCandidate, ResolvedPriorityScorePolicy, ResolveProjectMembershipOptions, RepoProjectRule, ResolvedProjectMembership, ResolvedTaskSoftCapPolicy, TaskSizingCalibrationReport,
  TaskSizingCalibrationSample, TaskSoftCapMode, TaskSoftCapPolicy, TicketBoardFieldsInput, TicketCreationFinding, TicketCreationFloor, TicketCreationInput, TicketCreationPolicy, TicketCreationValidationReport, ApplyDeliveryTransitionOptions, ApplyDeliveryTransitionReport, DeliveryEvent, DeliveryIssueActionResult, DeliveryLabelSpec, DeliveryState,
  DeliveryTransitionInput, DeliveryTransitionPlan, BoardItemRef, IssueRecord, ParityGraphQlPayload, ProjectParityNode, BoardItem, BoardSnapshot, MetricRecord, PriorityGraphQlPayload, PriorityScoreDrift, PriorityScoreDriftKind, PriorityScoreMissingSample, PriorityScoreRankAdvisory, ProjectBoardNode, ProjectFieldNode, ProjectItemNode,
  ReconcilePriorityScoreOptions, ReconcilePriorityScoreReport, DriftCandidateItem, DriftCandidateSet, KeyedWorkItemRef, RepoScopedWorkItemRef, TaskTrackerAdapter, TaskTrackerCapabilities, TaskTrackerProvider, WorkItemDeliveryBatchReport, WorkItemHierarchy, WorkItemNode, WorkItemRef, WorkItemTransitionContext, WorkItemTransitionResult, DriftAnomaly,
  DriftAuditReport, IssueHierarchyRecord, IssueRef, IssueTrackerAdapter, OpenIssueRecord, ParentSyncResult, PullRequestRecord, SubIssueNode, TrackerFetchLike, VerificationFloorEvaluation, VerificationLedger, VerificationRecord, VerificationStage, VerificationStatus,
} from './tracker/index.ts';
export { assertLightDarkShadowContrast, buildCdpPointerDragSequence, buildMediaEmulationParams, computeWcagContrastRatio, formatFourTierUiGateMarkdown, runFourTierUiVerificationGate } from './ui-gate/index.ts';
export type {
  UiVerificationSchemaVersion, UiVerificationTier, UiGateErrorCode, CdpMouseEventStep, CdpEmulatedMediaParams, Tier1HappyPathCheck, Tier2BoundarySpec, Tier3TransitionStep, Tier4PointerDragCheck, Tier4ContrastSample, FourTierUiGateSpec, TierExecutionOutcome, FourTierUiGateRunner, ContrastCheckResult, UiGateFinding, FourTierUiGateReport,
} from './ui-gate/index.ts';
export { detectExternalRepoProfile, renderPortableGovernanceConfig, runInitQuickstart } from './initQuickstart.ts'; export type { DetectedRepoProfile, InitQuickstartOptions, InitQuickstartResult } from './initQuickstart.ts';
export { runPublishSafetyAudit, DETERMINISTIC_VALIDATORS_INVENTORY, listDeterministicValidators } from './validators/index.ts'; export type { DeterministicValidatorCategory, DeterministicValidatorEntry, PublishSafetyAuditOptions, PublishSafetyAuditReport, PublishSafetyFinding } from './validators/index.ts';
export { createGitVcsAdapter, type GitVcsRunner } from './vcs/gitVcsAdapter.ts'; export { createInMemoryVcsAdapter, type InMemoryVcsState } from './vcs/inMemoryVcsAdapter.ts'; export { DEFAULT_PROTECTED_REFS, isProtectedVcsRef } from './vcs/protectedRef.ts'; export type { VcsKind, VcsPort } from './vcs/types.ts';
export { checkOfflineLockfileParity } from './pipeline/lockfileParity.ts';
export { computePipelineHash, createDefaultPipelineSpec } from './pipeline/pipelineSpec.ts';
export { runVerifyPipeline, type PipelineStepRunner, type RunVerifyPipelineOptions, type RunVerifyPipelineResult } from './pipeline/runVerifyPipeline.ts';
export { VERIFIED_TREE_STAMP_REL_PATH, readVerifiedTreeStamp, verifyTreeStamp, writeVerifiedTreeStamp } from './pipeline/verifiedTreeStamp.ts';
export type { LockfileParityFinding, LockfileParityReport, PipelineSpec, PipelineStageKind, PipelineStepSpec, VerifiedTreeCheckResult, VerifiedTreeStamp } from './pipeline/types.ts';
