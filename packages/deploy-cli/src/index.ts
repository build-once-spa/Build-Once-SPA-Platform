export {
  createVersionManifest,
  stampVersionManifest,
  validateVersionManifest,
} from './manifest.ts';
export type { CreateManifestInput, VersionManifest } from './manifest.ts';

export {
  STATIC_HOST_ADAPTERS,
  injectBasePathMeta,
  normalizeStaticBasePath,
  stampStaticHost,
} from './staticHostStamp.ts';
export type {
  StampStaticHostOptions,
  StampStaticHostResult,
  StaticHostPlatform,
  StaticHostPlatformAdapter,
  StaticHostStampContext,
} from './staticHostStamp.ts';

export { buildDeployPlan, executeDeployPlan } from './deployPlan.ts';
export type {
  AwsCommandStep,
  DeployMode,
  DeployPlan,
  DeployPlanOptions,
} from './deployPlan.ts';

export * from './providers/index.ts';

export {
  findSystemChromeExecutable,
  verifyBrowserSmoke,
} from './browserSmoke.ts';
export type {
  BrowserSmokeEngine,
  BrowserSmokeObservation,
  BrowserSmokeOptions,
  BrowserSmokeReport,
  BrowserSmokeRunner,
  ResolvedBrowserSmokeInput,
} from './browserSmoke.ts';

export {
  buildBoxContainmentEvalExpression,
  evaluateBoxContainment,
  probeBoxContainment,
} from './browser/boxContainmentProbe.ts';
export type {
  BoxContainmentProbeInput,
  BoxContainmentProbeOptions,
  BoxContainmentReport,
  BoxContainmentViolation,
  BoxElementSnapshot,
  BoxRect,
  BoxViewportMetrics,
  ProbeBoxContainmentRunnerOptions,
} from './browser/boxContainmentProbe.ts';

export { VERIFY_PLATFORMS, verifyLiveDeployment } from './verifyDeployment.ts';
export { verifyLiveOrigin } from './verify/liveOriginVerifier.ts';
export type {
  LiveOriginVerificationReport,
  LiveOriginVerifyOptions,
} from './verify/liveOriginVerifier.ts';
export type {
  VerificationCheckResult,
  VerificationReport,
  VerifyDeploymentOptions,
  VerifyPlatform,
} from './verifyDeployment.ts';

export * from './governanceExports.ts';
export * from './config/index.ts';

export {
  CLI_USAGE_TEXT,
  createFailedResponse,
  createSuccessfulResponse,
} from './constants/responses.ts';
export { injectDependencies } from './middleware/injectDependencies.ts';
export { createServices } from './services/index.ts';
export {
  applyCliMiddleware,
  dispatchCliCommand,
  parseCliFlags,
} from './router/index.ts';
export type {
  CliCommandEvent,
  CliCommandEventWithDeps,
  CliDependencies,
  CliFlags,
  CliMiddleware,
  CliMiddlewareNext,
  CliResponseBody,
  CliResponseEnvelope,
  CliServices,
} from './types/dependencies.ts';
