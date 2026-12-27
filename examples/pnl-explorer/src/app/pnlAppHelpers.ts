import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import { runPnlNetworkProbe, type PnlNetworkProof } from '../shared/api/pnlNetworkProof.ts';
import type { PnlFilterState } from '../shared/types.ts';

/** Creates the initial unfiltered PnL Explorer grid query state. */
export function createInitialPnlFilter(): PnlFilterState {
  return {
    region: 'ALL',
    assetClass: 'ALL',
    desk: 'ALL',
    searchQuery: '',
    sortKey: 'tickId',
    sortDir: 'asc',
  };
}

/** Creates the initial pending fetch() + SHA-256 verification state for `/finance/`. */
export function createInitialPnlProof(realBasePath: string): PnlNetworkProof {
  return {
    brokenUrl: '/assets/pnl-explorer.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/pnl-explorer.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
}

/** Minimal DOM root contract for in-place PnL proof/version updates. */
export interface PnlProofDomRoot {
  querySelector(selector: string): { textContent: string | null } | null;
}

/** Updates the live network proof card lines in place without a full root render. */
export function applyPnlNetworkProofDom(rootEl: PnlProofDomRoot, proof: PnlNetworkProof): void {
  const broken = rootEl.querySelector('#pnl-proof-broken');
  if (broken) broken.textContent = `fetch("${proof.brokenUrl}") → ${proof.brokenHttpStatus}`;
  const live = rootEl.querySelector('#pnl-proof-live');
  if (live) {
    live.textContent = `fetch(resolvedBundle) → ${proof.liveHttpStatus} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${proof.liveSha256}`;
  }
}

/** Updates the stamped version SHA label in place without a full root render. */
export function applyPnlVersionShaDom(rootEl: PnlProofDomRoot, sha: string): void {
  const el = rootEl.querySelector('#pnl-version-sha');
  if (el) el.textContent = sha;
}

/** Loads the live network proof and version SHA, updating the rendered proof in place. */
export function loadPnlLiveProof(
  rootEl: PnlProofDomRoot,
  realBasePath: string,
  onProof: (proof: PnlNetworkProof) => void,
  onVersionSha: (sha: string) => void,
): void {
  void runPnlNetworkProbe(realBasePath).then((proof) => {
    onProof(proof);
    applyPnlNetworkProofDom(rootEl, proof);
  });
  fetchPnlVersionSha(realBasePath, (sha) => {
    onVersionSha(sha);
    applyPnlVersionShaDom(rootEl, sha);
  });
}

/** Fetches the stamped `version.json` commit summary for the active `/finance/` mount. */
export function fetchPnlVersionSha(realBasePath: string, onResolved: (sha: string) => void): void {
  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      onResolved(d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-finance-sha');
    })
    .catch(() => {
      onResolved('offline-bundle');
    });
}
