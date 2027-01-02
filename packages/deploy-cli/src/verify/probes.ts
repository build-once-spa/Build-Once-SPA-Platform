import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { validateVersionManifest } from '../manifest.ts';
import type { VersionManifest } from '../manifest.ts';
import type { VerificationCheckResult } from '../verifyDeployment.ts';
import { VERIFY_PLATFORM } from './platforms.ts';
import type {
  BareSubpathRedirectInput,
  DeepLinkRewriteProbeInput,
  PreviewTokenBootstrapInput,
  VersionManifestProbeInput,
} from './types.ts';

/** Verifies ephemeral preview token cookie bootstrap and token stripping. */
export const checkPreviewTokenBootstrap = async ({
  origin,
  normalizedPath,
  targetUrl,
  isSubpathMount,
  previewToken,
  requestHeaders,
}: PreviewTokenBootstrapInput): Promise<VerificationCheckResult> => {
  const bareUrl = isSubpathMount ? `${origin}${normalizedPath.slice(0, -1)}` : targetUrl;
  const bootstrapUrl = `${bareUrl}?preview_token=${encodeURIComponent(previewToken)}`;
  const res = await fetch(bootstrapUrl, { redirect: 'manual' });

  const setCookie = res.headers.get('set-cookie') ?? '';
  const location = res.headers.get('location') ?? '';
  const cookiePair = setCookie.split(';', 1)[0] ?? '';
  const ok =
    res.status === 302 &&
    location === normalizedPath &&
    cookiePair.includes('=') &&
    !location.includes(previewToken);
  if (cookiePair) requestHeaders['cookie'] = cookiePair;

  return {
    name: 'preview-token-bootstrap',
    ok,
    detail: ok
      ? `302 -> ${location} with session cookie set and token stripped`
      : `Expected 302 -> ${normalizedPath} with cookie, got ${res.status} -> ${location}`,
  };
};

/** Verifies trailing-slash redirect normalization for bare subpath mounts across CDN platforms. */
export const checkBareSubpathRedirect = async ({
  origin,
  normalizedPath,
  requestHeaders,
  platform = VERIFY_PLATFORM.CLOUDFRONT,
}: BareSubpathRedirectInput): Promise<VerificationCheckResult> => {
  const bareUrl = `${origin}${normalizedPath.slice(0, -1)}`;
  const res = await fetch(bareUrl, { redirect: 'manual', headers: requestHeaders });

  const location = res.headers.get('location') ?? '';
  const allows301 = platform !== VERIFY_PLATFORM.CLOUDFRONT;
  const statusOk = allows301 ? res.status === 301 || res.status === 302 : res.status === 302;
  const locOk = allows301 ? location === normalizedPath || location.endsWith(normalizedPath) : location === normalizedPath;
  const ok = statusOk && locOk;

  return {
    name: 'bare-subpath-redirect',
    ok,
    detail: ok
      ? `${res.status} -> ${location}`
      : `Expected ${allows301 ? '301/302' : '302'} -> ${normalizedPath}, got ${res.status} -> ${location}`,
  };
};

/** Fetches and validates `version.json` build provenance against an optional expected SHA prefix. */
export const checkVersionManifest = async ({
  targetUrl,
  expectedSha,
  requestHeaders,
}: VersionManifestProbeInput): Promise<{ check: VerificationCheckResult; manifest?: VersionManifest }> => {
  const manifestUrl = `${targetUrl}version.json`;
  const manifestRes = await fetch(manifestUrl, { headers: requestHeaders });
  if (manifestRes.status !== HTTP_STATUS.OK) {
    return {
      check: {
        name: 'version-manifest',
        ok: false,
        detail: `Expected 200 from ${manifestUrl}, got ${manifestRes.status}`,
      },
    };
  }

  try {
    const manifest = validateVersionManifest((await manifestRes.json()) as unknown);
    const shaMatches = expectedSha
      ? manifest.commitSha.toLowerCase().startsWith(expectedSha.trim().toLowerCase())
      : true;

    return {
      manifest,
      check: {
        name: 'version-manifest',
        ok: shaMatches,
        detail: shaMatches
          ? `Valid manifest (${manifest.releaseId} @ ${manifest.commitSha.slice(0, 8)})`
          : `SHA mismatch: expected prefix "${expectedSha}", got "${manifest.commitSha}"`,
      },
    };
  } catch (err) {
    return {
      check: {
        name: 'version-manifest',
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  }
};

/** Verifies SPA deep-link HTML fallback and cache-control headers. */
export const checkDeepLinkHtmlRewrite = async ({
  deepUrl,
  requestHeaders,
  platform = VERIFY_PLATFORM.CLOUDFRONT,
}: DeepLinkRewriteProbeInput): Promise<VerificationCheckResult> => {
  const deepRes = await fetch(deepUrl, { headers: requestHeaders });
  const contentType = deepRes.headers.get('content-type') ?? '';
  const cacheControl = deepRes.headers.get('cache-control') ?? '';
  const isHtml = contentType.toLowerCase().includes('text/html');

  if (platform === VERIFY_PLATFORM.GITHUB_PAGES) {
    const statusAllowed = deepRes.status === HTTP_STATUS.OK || deepRes.status === HTTP_STATUS.NOT_FOUND;
    const bodyLower = statusAllowed && isHtml ? (await deepRes.text()).toLowerCase() : '';
    const hasHtmlDoc = bodyLower.includes('<!doctype html') || bodyLower.includes('<html');
    const deepOk = statusAllowed && isHtml && hasHtmlDoc;

    return {
      name: 'deep-link-html-rewrite',
      ok: deepOk,
      detail: deepOk
        ? `${deepRes.status} text/html SPA fallback${cacheControl ? ` (Cache-Control: ${cacheControl})` : ''}`
        : `Expected 200/404 text/html SPA document, got ${deepRes.status} (${contentType || 'unknown content-type'})`,
    };
  }

  const deepOk = deepRes.status === HTTP_STATUS.OK && isHtml && cacheControl.includes('max-age=');

  return {
    name: 'deep-link-html-rewrite',
    ok: deepOk,
    detail: deepOk
      ? `200 text/html with Cache-Control: ${cacheControl}`
      : `Expected 200 text/html with max-age, got ${deepRes.status} (${contentType}, ${cacheControl})`,
  };
};
