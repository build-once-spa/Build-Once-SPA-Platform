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

export { VERIFY_PLATFORMS, verifyLiveDeployment } from './verifyDeployment.ts';
export { verifyLiveOrigin } from './verify/liveOriginVerifier.ts';
export type { LiveOriginVerificationReport, LiveOriginVerifyOptions } from './verify/liveOriginVerifier.ts';
export type {
  VerificationCheckResult, VerificationReport, VerifyDeploymentOptions, VerifyPlatform,
} from './verifyDeployment.ts';

export * from './governanceExports.ts';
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

export { CLI_USAGE_TEXT, createFailedResponse, createSuccessfulResponse } from './constants/responses.ts';
export { injectDependencies } from './middleware/injectDependencies.ts';
export { createServices } from './services/createServices.ts';
export { applyCliMiddleware, dispatchCliCommand, parseCliFlags } from './router/cliRouter.ts';
export type {
  CliCommandEvent, CliCommandEventWithDeps, CliDependencies, CliFlags, CliMiddleware, CliMiddlewareNext,
  CliResponseBody, CliResponseEnvelope, CliServices,
} from './types/dependencies.ts';
