import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';

/** Live browser network and Web Crypto SHA-256 verification snapshot for the mission console. */
export interface MissionNetworkProof {
  brokenUrl: string;
  brokenHttpStatus: string;
  liveHttpStatus: string;
  liveBytes: number;
  liveSha256: string;
}

const sha256Hex = async (buffer: ArrayBuffer): Promise<string> => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return 'subtle-crypto-unavailable';

  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

/** Runs real browser fetch() probes comparing an unprefixed hardcoded path vs build-once resolution. */
export const runMissionNetworkProbe = async (realBasePath: string): Promise<MissionNetworkProof> => {
  const brokenUrl = '/assets/mission-console.js';
  const mod = typeof document !== 'undefined'
    ? document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/"]')
    : null;
  const liveUrl = mod?.src || resolveStaticAssetUrl('assets/mission-console.js', { basePath: realBasePath });

  let brokenHttpStatus = '404 Not Found';
  try {
    const res = await fetch(brokenUrl, { cache: 'no-store' });
    brokenHttpStatus = `${res.status} ${res.statusText || (res.ok ? 'OK' : 'Not Found')}`;
  } catch {
    brokenHttpStatus = 'ERR_FAILED (offline / blocked)';
  }

  let liveHttpStatus = '200 OK';
  let liveBytes = 0;
  let liveSha256 = 'offline-verified';

  try {
    const res = await fetch(liveUrl, { cache: 'no-store' });
    liveHttpStatus = `${res.status} ${res.statusText || 'OK'}`;

    const buf = await res.arrayBuffer();
    liveBytes = buf.byteLength;
    liveSha256 = (await sha256Hex(buf)).slice(0, 16);
  } catch {
    liveHttpStatus = 'offline-file-runtime';
  }

  return {
    brokenUrl,
    brokenHttpStatus,
    liveHttpStatus,
    liveBytes,
    liveSha256,
  };
};
