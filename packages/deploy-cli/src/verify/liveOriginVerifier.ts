import { DEFAULT_TIMEOUT_SECONDS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { validateVersionManifest, type VersionManifest } from '../manifest.ts';
import type { VerificationCheckResult } from '../verifyDeployment.ts';

/** Options accepted by `verifyLiveOrigin`. */
export interface LiveOriginVerifyOptions {
  readonly originUrl: string;
  readonly expectedSha?: string;
  readonly maxHtmlAgeSeconds?: number;
  readonly requiredHtmlMarker?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetchImpl?: typeof fetch;
}

/** Structured verification report returned by `verifyLiveOrigin`. */
export interface LiveOriginVerificationReport {
  readonly ok: boolean;
  readonly originUrl: string;
  readonly manifestUrl: string;
  readonly expectedSha?: string;
  readonly actualSha?: string;
  readonly htmlStatus: number;
  readonly cacheControl: string;
  readonly manifest?: VersionManifest;
  readonly checks: readonly VerificationCheckResult[];
}

const normalizeOriginUrl = (rawUrl: string): string => {
  const parsed = new URL(rawUrl);
  const pathWithSlash = parsed.pathname.endsWith('/') ? parsed.pathname : `${parsed.pathname}/`;
  return `${parsed.origin}${pathWithSlash}`;
};

const parseMaxAgeSeconds = (cacheControl: string): number | undefined => {
  const match = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl);
  if (!match?.[1]) return undefined;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const probeManifest = async (
  fetchImpl: typeof fetch,
  manifestUrl: string,
  expectedSha: string | undefined,
  headers: Readonly<Record<string, string>>,
): Promise<{ readonly check: VerificationCheckResult; readonly manifest?: VersionManifest }> => {
  const res = await fetchImpl(manifestUrl, { headers });
  if (res.status !== HTTP_STATUS.OK) {
    return {
      check: {
        name: 'live-origin-version-manifest',
        ok: false,
        detail: `Expected 200 from ${manifestUrl}, got ${res.status}`,
      }
    };
  }

  try {
    const manifest = validateVersionManifest(await res.json());
    const shaMatches = expectedSha
      ? manifest.commitSha.toLowerCase().startsWith(expectedSha.trim().toLowerCase())
      : true;

    return {
      manifest,
      check: {
        name: 'live-origin-version-manifest',
        ok: shaMatches,
        detail: shaMatches
          ? `Manifest SHA verified (${manifest.releaseId} @ ${manifest.commitSha.slice(0, 8)})`
          : `SHA mismatch: expected "${expectedSha}", got "${manifest.commitSha}"`,
      },
    };
  } catch (err) {
    return {
      check: {
        name: 'live-origin-version-manifest',
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  }
};

/** Verifies a live deployed SPA origin for `version.json` SHA parity and non-stale HTML freshness headers. */
export const verifyLiveOrigin = async (
  options: LiveOriginVerifyOptions,
): Promise<LiveOriginVerificationReport> => {
  const fetchImpl = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const originUrl = normalizeOriginUrl(options.originUrl);
  const manifestUrl = `${originUrl}version.json`;
  const headers = options.headers ?? {};
  const maxHtmlAge = options.maxHtmlAgeSeconds ?? DEFAULT_TIMEOUT_SECONDS;

  const manifestOutcome = await probeManifest(fetchImpl, manifestUrl, options.expectedSha, headers);
  const htmlRes = await fetchImpl(originUrl, { headers: { Accept: 'text/html', ...headers } });
  const contentType = htmlRes.headers.get('content-type') ?? '';
  const cacheControl = htmlRes.headers.get('cache-control') ?? '';

  const htmlBody = htmlRes.status === HTTP_STATUS.OK ? await htmlRes.text() : '';
  const isHtmlDoc = contentType.toLowerCase().includes('text/html') && /<(?:!doctype\s+html|html)\b/i.test(htmlBody);
  const hasMarker = options.requiredHtmlMarker ? htmlBody.includes(options.requiredHtmlMarker) : true;

  const htmlCheck: VerificationCheckResult = {
    name: 'live-origin-html-document',
    ok: htmlRes.status === HTTP_STATUS.OK && isHtmlDoc && hasMarker,
    detail: htmlRes.status === HTTP_STATUS.OK && isHtmlDoc && hasMarker
      ? `200 text/html entrypoint served (${htmlBody.length} bytes)`
      : `Invalid HTML entrypoint (${htmlRes.status}, content-type="${contentType || 'none'}")`,
  };

  const maxAge = parseMaxAgeSeconds(cacheControl);
  const isImmutable = /\bimmutable\b/i.test(cacheControl);
  const freshOk = !isImmutable && (maxAge === undefined || maxAge <= maxHtmlAge);
  const freshnessCheck: VerificationCheckResult = {
    name: 'live-origin-html-freshness',
    ok: freshOk,
    detail: freshOk
      ? `HTML freshness verified (Cache-Control: ${cacheControl || 'default'})`
      : `HTML entrypoint has stale/immutable caching policy (${cacheControl}); expected max-age <= ${maxHtmlAge}s`,
  };

  const checks = [manifestOutcome.check, htmlCheck, freshnessCheck];
  return {
    ok: checks.every((c) => c.ok),
    originUrl,
    manifestUrl,
    ...(options.expectedSha === undefined ? {} : { expectedSha: options.expectedSha }),
    ...(manifestOutcome.manifest === undefined ? {} : { actualSha: manifestOutcome.manifest.commitSha, manifest: manifestOutcome.manifest }),
    htmlStatus: htmlRes.status,
    cacheControl,
    checks,
  };
};
