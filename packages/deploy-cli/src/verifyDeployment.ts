import { verifyBrowserSmoke } from './browserSmoke.ts';
import type { BrowserSmokeOptions } from './browserSmoke.ts';
import type { VersionManifest } from './manifest.ts';
import { checkVersionManifestWithRetry } from './verify/manifestRetry.ts';
import { VERIFY_PLATFORM, VERIFY_PLATFORMS } from './verify/platforms.ts';
import { checkBareSubpathRedirect, checkDeepLinkHtmlRewrite, checkPreviewTokenBootstrap } from './verify/probes.ts';
import type { VerifyPlatform } from './verify/types.ts';

export { VERIFY_PLATFORMS };
export type { VerifyPlatform };

/** Target URL, hosting profile, retry policy, and assertion toggles for live deployment verification. */
export interface VerifyDeploymentOptions {
  url: string;
  platform?: VerifyPlatform;
  expectedSha?: string;
  deepLinkPath?: string;
  previewToken?: string;
  checkBareRedirect?: boolean;
  retryAttempts?: number;
  retryDelayMs?: number;
  browserSmoke?: boolean | Omit<BrowserSmokeOptions, 'url'>;
}

/** Individual named pass/fail probe outcome included in deployment and browser smoke reports. */
export interface VerificationCheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

/** Aggregated live-deployment verification report including the fetched `version.json` manifest. */
export interface VerificationReport {
  ok: boolean;
  targetUrl: string;
  manifest?: VersionManifest;
  checks: VerificationCheckResult[];
}

export const verifyLiveDeployment = async (
  options: VerifyDeploymentOptions,
): Promise<VerificationReport> => {
  const parsed = new URL(options.url);
  const normalizedPath = parsed.pathname.endsWith('/')
    ? parsed.pathname
    : `${parsed.pathname}/`;
  const targetUrl = `${parsed.origin}${normalizedPath}`;
  const platform: VerifyPlatform = options.platform ?? VERIFY_PLATFORM.CLOUDFRONT;

  const isSubpathMount = normalizedPath !== '/';
  const shouldCheckBareRedirect = options.checkBareRedirect ?? isSubpathMount;
  const deepLinkSegment = (options.deepLinkPath ?? 'items/99').replace(/^\/+/, '');
  const deepUrl = `${targetUrl}${deepLinkSegment}`;

  const checks: VerificationCheckResult[] = [];
  const requestHeaders: Record<string, string> = {};

  if (options.previewToken) {
    checks.push(
      await checkPreviewTokenBootstrap({
        origin: parsed.origin,
        normalizedPath,
        targetUrl,
        isSubpathMount,
        previewToken: options.previewToken,
        requestHeaders,
      }),
    );
  }

  if (shouldCheckBareRedirect && isSubpathMount) {
    checks.push(
      await checkBareSubpathRedirect({
        origin: parsed.origin,
        normalizedPath,
        requestHeaders,
        platform,
      }),
    );
  }

  const manifestOutcome = await checkVersionManifestWithRetry({
    targetUrl,
    ...(options.expectedSha !== undefined ? { expectedSha: options.expectedSha } : {}),
    requestHeaders,
    ...(options.retryAttempts !== undefined ? { retryAttempts: options.retryAttempts } : {}),
    ...(options.retryDelayMs !== undefined ? { retryDelayMs: options.retryDelayMs } : {}),
  });
  checks.push(manifestOutcome.check);

  checks.push(await checkDeepLinkHtmlRewrite({ deepUrl, requestHeaders, platform }));

  if (options.browserSmoke) {
    const smokeOpts =
      typeof options.browserSmoke === 'object' ? options.browserSmoke : {};
    const smokeUrl = platform === 'github-pages' ? targetUrl : deepUrl;
    const previewToken = smokeOpts.previewToken ?? options.previewToken;
    const browserReport = await verifyBrowserSmoke({
      ...smokeOpts,
      url: smokeUrl,
      ...(previewToken !== undefined ? { previewToken } : {}),
    });
    checks.push(...browserReport.checks);
  }

  return {
    ok: checks.every((c) => c.ok),
    targetUrl,
    ...(manifestOutcome.manifest !== undefined ? { manifest: manifestOutcome.manifest } : {}),
    checks,
  };
};
