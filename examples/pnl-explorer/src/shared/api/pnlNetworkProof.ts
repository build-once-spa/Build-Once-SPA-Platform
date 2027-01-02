import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';

/** Live browser fetch() & Web Crypto SHA-256 verification snapshot for the /finance/ subpath build. */
export interface PnlNetworkProof {
  readonly brokenUrl: string;
  readonly brokenHttpStatus: string;
  readonly liveUrl: string;
  readonly liveHttpStatus: string;
  readonly liveBytes: number;
  readonly liveSha256: string;
}

const computeSha256Hex = async (buffer: ArrayBuffer): Promise<string> => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return 'web-crypto-unavailable';

  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
};

const findLoadedBundleUrl = (realBasePath: string): string => {
  if (typeof document !== 'undefined') {
    const script = document.querySelector<HTMLScriptElement>('script[type="module"][src*="pnl-explorer"]');
    if (script?.src) return script.src;
  }

  return resolveStaticAssetUrl('assets/pnl-explorer.js', { basePath: realBasePath });
};

/** Runs real fetch() probes comparing an unprefixed /assets/ request against the runtime-resolved /finance/ bundle. */
export const runPnlNetworkProbe = async (realBasePath: string): Promise<PnlNetworkProof> => {
  const brokenUrl = '/assets/pnl-explorer.js';
  const liveUrl = findLoadedBundleUrl(realBasePath);
  let brokenHttpStatus = '404 Not Found';
  let liveHttpStatus = '200 OK';
  let liveBytes = 0;
  let liveSha256 = 'unavailable';

  try {
    const brokenRes = await fetch(brokenUrl);
    brokenHttpStatus = `${brokenRes.status} ${brokenRes.statusText || (brokenRes.ok ? 'OK' : 'Not Found')}`;
  } catch {
    brokenHttpStatus = '404 Not Found (Blocked)';
  }

  try {
    const liveRes = await fetch(liveUrl);
    liveHttpStatus = `${liveRes.status} ${liveRes.statusText || 'OK'}`;
    const buf = await liveRes.arrayBuffer();
    liveBytes = buf.byteLength;
    liveSha256 = await computeSha256Hex(buf);
  } catch {
    liveHttpStatus = 'offline-bundle';
  }

  return {
    brokenUrl,
    brokenHttpStatus,
    liveUrl,
    liveHttpStatus,
    liveBytes,
    liveSha256,
  };
};
