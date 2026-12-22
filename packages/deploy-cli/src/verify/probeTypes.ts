/**
 * Supported target hosting platform profiles for live post-deploy verification probes.
 */
export type VerifyPlatform =
  | 'cloudfront'
  | 'github-pages'
  | 'cloudflare-pages'
  | 'netlify'
  | 'firebase-hosting';

/**
 * Canonical list of `--platform` values accepted by `verifyLiveDeployment` and the `verify` CLI.
 */
export const VERIFY_PLATFORMS: readonly VerifyPlatform[] = [
  'cloudfront',
  'github-pages',
  'cloudflare-pages',
  'netlify',
  'firebase-hosting',
];

/**
 * Parameters for verifying ephemeral preview token cookie bootstrap and redirect stripping.
 */
export interface PreviewTokenBootstrapInput {
  origin: string;
  normalizedPath: string;
  targetUrl: string;
  isSubpathMount: boolean;
  previewToken: string;
  requestHeaders: Record<string, string>;
}

/**
 * Parameters for verifying trailing-slash normalization on bare subpath mounts.
 */
export interface BareSubpathRedirectInput {
  origin: string;
  normalizedPath: string;
  requestHeaders: Record<string, string>;
  platform?: VerifyPlatform;
}

/**
 * Parameters for fetching and validating `version.json` build provenance.
 */
export interface VersionManifestProbeInput {
  targetUrl: string;
  expectedSha?: string;
  requestHeaders: Record<string, string>;
}

/**
 * Parameters for polling `version.json` across CDN edge propagation windows.
 */
export interface VersionManifestRetryInput extends VersionManifestProbeInput {
  retryAttempts?: number;
  retryDelayMs?: number;
}

/**
 * Parameters for asserting SPA deep-link HTML fallback and cache-control headers.
 */
export interface DeepLinkRewriteProbeInput {
  deepUrl: string;
  requestHeaders: Record<string, string>;
  platform?: VerifyPlatform;
}
