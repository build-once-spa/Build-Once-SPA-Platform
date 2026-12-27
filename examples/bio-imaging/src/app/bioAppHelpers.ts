import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import { SLICE_DEPTH_RANGE, WINDOW_LEVEL_RANGE, WINDOW_WIDTH_RANGE } from '../shared/data/bioSliderSpecs.ts';
import type { BioNetworkProof, SliceViewerSettings } from '../shared/types.ts';

/** Creates default 16-bit slice viewer settings from slider defaults. */
export function createDefaultSliceSettings(): SliceViewerSettings {
  return {
    windowWidth: WINDOW_WIDTH_RANGE.fallback,
    windowLevel: WINDOW_LEVEL_RANGE.fallback,
    lut: 'viridis',
    sliceZ: SLICE_DEPTH_RANGE.fallback,
  };
}

/** Creates initial pending network proof state for `/bio/`. */
export function createInitialBioProof(realBasePath: string): BioNetworkProof {
  return {
    brokenUrl: '/assets/bio-imaging.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/bio-imaging.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
}

/** Fetches the stamped `version.json` commit summary for the active `/bio/` mount. */
export function fetchBioVersionSha(realBasePath: string, onResolved: (sha: string) => void): void {
  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      onResolved(d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-bio-sha');
    })
    .catch(() => {
      onResolved('offline-bundle');
    });
}
