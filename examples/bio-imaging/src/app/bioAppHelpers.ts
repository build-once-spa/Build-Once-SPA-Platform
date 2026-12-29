import {
  fetchVersionManifest,
  formatVersionSummary,
  resolveStaticAssetUrl,
} from '@build-once-spa/runtime-base-path';
import { runBioNetworkProbe } from '../shared/api/bioNetworkProof.ts';
import { SLICE_DEPTH_RANGE, WINDOW_LEVEL_RANGE, WINDOW_WIDTH_RANGE } from '../shared/data/bioSliderSpecs.ts';
import type { BioNetworkProof, SliceViewerSettings } from '../shared/types.ts';

/** Creates default 16-bit slice viewer settings from slider defaults. */
export const createDefaultSliceSettings = (): SliceViewerSettings => {
  return {
    windowWidth: WINDOW_WIDTH_RANGE.fallback,
    windowLevel: WINDOW_LEVEL_RANGE.fallback,
    lut: 'viridis',
    sliceZ: SLICE_DEPTH_RANGE.fallback,
  };
};

/** Creates initial pending network proof state for `/bio/`. */
export const createInitialBioProof = (realBasePath: string): BioNetworkProof => {
  return {
    brokenUrl: '/assets/bio-imaging.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/bio-imaging.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
};

/** Minimal DOM root contract for in-place bio proof/version updates. */
export interface BioProofDomRoot {
  querySelector(selector: string): { textContent: string | null } | null;
}

/** Updates the live network proof card lines in place without a full root render. */
export const applyBioNetworkProofDom = (rootEl: BioProofDomRoot, proof: BioNetworkProof): void => {
  const broken = rootEl.querySelector('#bio-proof-broken');
  if (broken) broken.textContent = `fetch("${proof.brokenUrl}") → ${proof.brokenHttpStatus}`;
  const live = rootEl.querySelector('#bio-proof-live');
  if (live) {
    live.textContent = `fetch(resolvedBundle) → ${proof.liveHttpStatus} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${proof.liveSha256}`;
  }
};

/** Updates the stamped version SHA label in place without a full root render. */
export const applyBioVersionShaDom = (rootEl: BioProofDomRoot, sha: string): void => {
  const el = rootEl.querySelector('#bio-version-sha');
  if (el) el.textContent = sha;
};

/** Loads the live network proof and version SHA, updating the rendered proof in place. */
export const loadBioLiveProof = (
  rootEl: BioProofDomRoot,
  realBasePath: string,
  onProof: (proof: BioNetworkProof) => void,
  onVersionSha: (sha: string) => void,
): void => {
  void runBioNetworkProbe(realBasePath).then((proof) => {
    onProof(proof);
    applyBioNetworkProofDom(rootEl, proof);
  });
  fetchBioVersionSha(realBasePath, (sha) => {
    onVersionSha(sha);
    applyBioVersionShaDom(rootEl, sha);
  });
};

/** Fetches the stamped `version.json` commit summary for the active `/bio/` mount. */
export const fetchBioVersionSha = (realBasePath: string, onResolved: (sha: string) => void): void => {
  void fetchVersionManifest({ basePath: realBasePath })
    .then((manifest) => onResolved(formatVersionSummary(manifest, 'local-bio-sha')));
};
