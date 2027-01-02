export { DEFAULT_CLI_ERROR_MESSAGE } from '@build-once-spa/contracts/cli';
export { createVersionManifest, stampVersionManifest, validateVersionManifest } from './manifest.ts';
export type { CreateManifestInput, VersionManifest } from './manifest.ts';

export {
  STATIC_HOST_ADAPTERS, injectBasePathMeta, normalizeStaticBasePath, stampStaticHost,
} from './staticHostStamp.ts';
export type {
  StampStaticHostOptions, StampStaticHostResult, StaticHostPlatform, StaticHostPlatformAdapter,
  StaticHostStampContext,
} from './staticHostStamp.ts';

export { buildDeployPlan, executeDeployPlan } from './deployPlan.ts';
export type { AwsCommandStep, DeployMode, DeployPlan, DeployPlanOptions } from './deployPlan.ts';

export { createAwsS3CloudFrontAdapter } from './providers/awsS3CloudFrontAdapter.ts';
export { FIREBASE_SPARK_QUOTAS, HOSTING_PROVIDERS, isHostingProviderId } from './providers/constants.ts';
export {
  createFirebaseHostingRestClient, evaluateFirebaseSparkQuotas, type EnsurePreviewChannelOptions,
  type EnsurePreviewChannelResult, type FirebasePreviewChannelInfo, type FirebaseRestClientOptions,
  type HostingFetchLike, type StaticUploadFile,
} from './providers/firebaseRestClient.ts';
export {
  ensureFirebaseHostingSite, type EnsureFirebaseSiteOptions, type EnsureFirebaseSiteResult,
} from './providers/firebaseSiteProvisioner.ts';
export { createGcpFirebaseHostingAdapter } from './providers/gcpFirebaseHostingAdapter.ts';
export { executeHostingPlan, resolveHostingProviderAdapter } from './providers/hostingPlanExecutor.ts';
export {
  isAgenticKillSwitchActive, openAutoRevertPullRequest, resolveLastLiveVerifiedSha, type AutoRevertPrResult,
  type LastVerifiedShaResult, type OpenAutoRevertPrOptions, type ResolveLastVerifiedOptions,
} from './providers/rollbackOrchestrator.ts';
export type {
  HostingExecutionPlan, HostingPreviewCleanupSpec, HostingPreviewSpec, HostingProviderAdapter,
  HostingProviderId, HostingReleaseSpec, HostingRollbackSpec, ProviderCommandStep, SparkQuotaEvaluation,
} from './providers/types.ts';

export { findSystemChromeExecutable, verifyBrowserSmoke } from './browserSmoke.ts';
export type {
  BrowserSmokeEngine, BrowserSmokeObservation, BrowserSmokeOptions, BrowserSmokeReport, BrowserSmokeRunner,
  ResolvedBrowserSmokeInput,
} from './browserSmoke.ts';

export {
  buildBoxContainmentEvalExpression, evaluateBoxContainment, probeBoxContainment,
} from './browser/boxContainmentProbe.ts';
export type {
  BoxContainmentProbeInput, BoxContainmentProbeOptions, BoxContainmentReport, BoxContainmentViolation,
  BoxElementSnapshot, BoxRect, BoxViewportMetrics, ProbeBoxContainmentRunnerOptions,
} from './browser/boxContainmentProbe.ts';

export {
  buildHydrationStabilityEvalExpression, evaluateHydrationStabilityProbe, probeHydrationStability,
} from './browser/hydrationStabilityProbe.ts';
export type {
  HydrationOverlaySnapshot, HydrationStabilityProbeInput, HydrationStabilityProbeOptions,
  HydrationStabilityReport, HydrationStabilityViolation, ProbeHydrationStabilityOptions,
} from './browser/hydrationStabilityProbe.ts';

export { VERIFY_PLATFORMS, verifyLiveDeployment } from './verifyDeployment.ts';
export { scanDistArtifactPurity } from './qualify/artifactPurityProbe.ts';
export { runQualify } from './qualify/qualifyRunner.ts';
export { formatQualifyMarkdown } from './qualify/qualifyScorecard.ts';
export { DEFAULT_QUALIFY_THRESHOLDS, QUALIFY_VIEWPORTS } from './qualify/qualifyDefaults.ts';
export { buildUxFloorEvalExpression, evaluateUxFloorMetrics } from './qualify/uxFloorProbe.ts';
export type {
  ArtifactPurityFinding, ArtifactPurityResult, QualifyOptions, QualifyReport, QualifyRouteStateProbe,
  QualifyStateKind, QualifyThresholds, QualifyViewport, QualifyViewportName, RouteQualifyResult,
  UxFloorMetrics, UxFloorViolation,
} from './qualify/types.ts';
export type { EvaluateUxFloorInput, UxFloorDomSnapshot } from './qualify/uxFloorProbe.ts';
export { verifyLiveOrigin } from './verify/liveOriginVerifier.ts';
export type { LiveOriginVerificationReport, LiveOriginVerifyOptions } from './verify/liveOriginVerifier.ts';
export type {
  VerificationCheckResult, VerificationReport, VerifyDeploymentOptions, VerifyPlatform,
} from './verifyDeployment.ts';

export {
  FALLBACK_RFC_MANIFEST, PR_COMMENT_MARKER, REQUIRED_PR_TEMPLATE_SECTIONS, RFC_SCORE_COMMENT_MARKER,
  checkRepoQualityContract, detectDependencyCycles, dispatchGovernanceCli, evaluatePullRequest, expandSimpleGlob,
  extractClosingTicketRefs, formatRfcScoreMarkdown, formatRfcScoreSarif, isFloatingGitRef, loadRfcManifest,
  parseCoverageTotals, renderPrPreviewComment, runCoverageGate, runRfcScore, validatePrTemplateContent,
  CONFIG_FILE_CANDIDATES, DEFAULT_COVERAGE_THRESHOLDS, DEFAULT_GOVERNANCE_CONFIG, DEFAULT_LINT_CONFIG,
  DEFAULT_PR_POLICY, DEFAULT_RFC_SOURCE_CONFIG, DEFAULT_TICKET_SYNC_POLICY, GOVERNANCE_PRESETS,
  defineGovernanceConfig, loadGovernanceConfig, mergeGovernanceConfig, checkSemanticReadability, runRfcLint,
  DELIVERY_EVENTS, DELIVERY_LABEL_SPECS, DELIVERY_STATES, applyDeliveryTransitionToGithub, auditTicketDrift,
  computeDeliveryTransition, createGitHubTrackerAdapter, extractDeliveryIssueNumbers, formatDriftAuditMarkdown,
  resolveCurrentDeliveryState, syncParentIssue,
} from './governanceExports.ts';
export type {
  CoverageGateOptions, CoverageGateReport, LoadedRfcManifest, ParsedCoverageTotals, PrChangedFileInput, PrGateFinding,
  PrGateInput, PrGateReport, PrTemplateValidationResult, PullRequestRecord, RenderPrCommentInput,
  RepoQualityContractOptions, RepoQualityContractResult, RfcBreakdownEntry, RfcFetchLike, RfcManifest,
  RfcManifestThresholds, RfcRuleEngine, RfcRuleSpec, RfcRuleTier, RfcScoreFinding, RfcScoreOptions, RfcScoreReport,
  RfcScoreStatus, ConventionalTitleConfig, CoverageConfig, DiffSizeBudgetConfig, DriftAuditPolicyConfig,
  GovernanceConfig, GovernancePresetName, LintBoundaryDirsConfig, LintConfig, LoadedGovernanceConfig, PrPolicyConfig,
  ProjectBoardSyncConfig, PublishSafetyConfig, ReadabilityConfig, RfcScoreConfig, TicketLinkPolicyConfig,
  TicketSyncConfig, RfcLintOptions, RfcLintReport, ApplyDeliveryTransitionOptions, ApplyDeliveryTransitionReport,
  DeliveryEvent, DeliveryIssueActionResult, DeliveryLabelSpec, DeliveryState, DeliveryTransitionInput,
  DeliveryTransitionPlan, DriftAnomaly, DriftAuditReport, GitHubTrackerAdapterOptions, IssueHierarchyRecord, IssueRef,
  IssueTrackerAdapter, OpenIssueRecord, ParentSyncResult, SubIssueNode, TrackerFetchLike,
} from './governanceExports.ts';
export { signRuntimeConfigOverlay, verifyRuntimeConfigOverlay } from './config/configOverlaySigner.ts';
export {
  type SecretLeakFinding, type ValidateEnvConfigOptions, type ValidateEnvConfigResult,
  type ResolveEnvConfigOptions, type ResolvedEnvConfig, type AmbientEnvScanResult,
  type RuntimeConfigOverlayPayload, type SignRuntimeConfigOverlayOptions, type SignedRuntimeConfigOverlay,
  type VerifyRuntimeConfigOverlayResult, CONFIG_SCHEMA_VERSION, detectSecretLeak, validateEnvConfigPayload,
  resolveEnvConfigFromAllowlist, scanAmbientProcessEnv,
} from './config/configSecretsLoader.ts';
export {
  DEFAULT_FIREBASE_API_BASE_URL, DEFAULT_GITHUB_API_BASE_URL, resolveDeployProcessEnv, resolveChromePathEnv,
  resolveFirebaseEnvDefaults, resolveGitHubTokenEnv, isAgenticKillSwitchEnv,
} from './config/defaults.ts';

export {
  DEFAULT_RELEASE_CHANNELS, RELEASE_CHANNEL_JSON_SCHEMA, RELEASE_CHANNEL_SCHEMA_VERSION,
  ReleaseChannelConfigError, buildChannelManifest, computeLockfileFingerprint,
  computeLockfileFingerprintFromContent, computeLockfileFingerprintFromFile, emitChannelManifests,
  resolveReleaseChannelOverlay, validateReleaseChannelConfig,
} from './releaseChannels.ts';
export {
  applyK8sPreviewEnvironment, buildK8sPreviewEnvironmentPlan, reapK8sPreviewEnvironments,
  type ApplyK8sPreviewEnvironmentOptions, type ApplyK8sPreviewEnvironmentResult,
  type K8sPreviewEnvironmentPlan, type K8sPreviewEnvironmentPlanOptions,
  type ReapK8sPreviewEnvironmentsOptions,
} from './deploy/previewEnvironments.ts';
export type {
  BuiltInReleaseChannel, EmitChannelManifestsOptions, EmitChannelManifestsResult, OverlayLayerSource,
  OverlayPrimitive, OverlayRecord, OverlayValue, ReleaseChannelErrorCode, ReleaseChannelManifest,
  ReleaseChannelOverlayConfig, ResolveReleaseChannelOptions, ResolvedReleaseChannel,
} from './releaseChannels.ts';
export { OVERLAY_LAYER_SOURCE, isOverlayLayerSource } from './config/overlayEnums.ts';
export {
  BUILT_IN_RELEASE_CHANNEL, RELEASE_CHANNEL_ERROR_CODE, isBuiltInReleaseChannel, isReleaseChannelErrorCode,
} from './config/releaseChannelEnums.ts';
export { SECRET_LEAK_REASON, isSecretLeakReason } from './config/secretLeakEnums.ts';
export { CLI_USAGE_TEXT, createFailedResponse, createSuccessfulResponse } from './constants/responses.ts';
export { injectDependencies } from './middleware/injectDependencies.ts';
export { createServices } from './services/createServices.ts';
export { applyCliMiddleware, dispatchCliCommand, parseCliFlags } from './router/cliRouter.ts';
export type {
  CliCommandEvent, CliCommandEventWithDeps, CliDependencies, CliFlags, CliMiddleware, CliMiddlewareNext,
  CliResponseBody, CliResponseEnvelope, CliServices,
} from './types/dependencies.ts';
