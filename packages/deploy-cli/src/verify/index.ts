export { verifyLiveOrigin } from './liveOriginVerifier.ts';
export type {
  LiveOriginVerificationReport,
  LiveOriginVerifyOptions,
} from './liveOriginVerifier.ts';
export {
  DEFAULT_VERIFY_RETRY_DELAY_MS,
  MAX_VERIFY_RETRY_ATTEMPTS,
  checkVersionManifestWithRetry,
} from './manifestRetry.ts';
export {
  checkBareSubpathRedirect,
  checkDeepLinkHtmlRewrite,
  checkPreviewTokenBootstrap,
  checkVersionManifest,
} from './probes.ts';
export { VERIFY_PLATFORMS } from './platforms.ts';
export type {
  BareSubpathRedirectInput,
  DeepLinkRewriteProbeInput,
  PreviewTokenBootstrapInput,
  VerifyPlatform,
  VersionManifestProbeInput,
  VersionManifestRetryInput,
} from './types.ts';
