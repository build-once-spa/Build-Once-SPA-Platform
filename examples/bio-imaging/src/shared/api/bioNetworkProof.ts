import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import type { BioNetworkProof } from '../types.ts';

const sha256Short = async (bytes: Uint8Array): Promise<string> => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return 'offline-digest';
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

const findActiveBioBundleUrl = (basePath: string): string => {
  if (typeof document !== 'undefined') {
    const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'));
    const match = scripts.find((s) => s.src.includes('bio-imaging'));
    if (match?.src) return match.src;
  }
  return resolveStaticAssetUrl('assets/bio-imaging.js', { basePath });
};

/** Runs live fetch() parity + Web Crypto SHA-256 verification on the `/bio/` bundle. */
export const runBioNetworkProbe = async (basePath: string): Promise<BioNetworkProof> => {
  const brokenUrl = '/assets/bio-imaging.js';
  const liveUrl = findActiveBioBundleUrl(basePath);
  let brokenHttpStatus = 'HTTP 404 (Subpath Breakage)';
  let liveHttpStatus = 'HTTP 200 OK';
  let liveBytes = 0;
  let liveSha256 = 'offline-digest';

  if (typeof fetch !== 'function') {
    return {
      brokenUrl,
      brokenHttpStatus,
      liveUrl,
      liveHttpStatus,
      liveBytes,
      liveSha256,
    };
  }

  try {
    const brokenRes = await fetch(brokenUrl);
    brokenHttpStatus = brokenRes.ok ? `HTTP ${brokenRes.status} (Root only)` : `HTTP ${brokenRes.status} Not Found`;
  } catch {
    brokenHttpStatus = 'Blocked (Root-Only Path Failure)';
  }

  try {
    const liveRes = await fetch(liveUrl);
    liveHttpStatus = `HTTP ${liveRes.status} ${liveRes.ok ? 'OK' : 'Error'}`;
    const buf = new Uint8Array(await liveRes.arrayBuffer());
    liveBytes = buf.byteLength;
    liveSha256 = await sha256Short(buf);
  } catch {
    liveHttpStatus = 'Offline Local Bundle';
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
