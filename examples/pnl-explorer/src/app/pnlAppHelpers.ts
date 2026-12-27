import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import type { PnlNetworkProof } from '../shared/api/pnlNetworkProof.ts';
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
