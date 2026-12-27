import { resolveBasePath, resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import {
  prefersReducedMotion,
  type DogfoodDrawerState,
  type GuidedTourState,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '#shared';
import type { MissionConsoleState } from './fmv/index.ts';
import type { MissionNetworkProof } from './liveNetworkProof.ts';
import { buildEnclaveBrowserPath } from './missionActionBindings.ts';
import { FMV_SOURCE_TABS } from './missionCatalog.ts';
import { ENCLAVE_PROFILES, type EnclaveTargetProfile } from './missionData.ts';
import type { MissionConsoleModel } from './missionRender.ts';

/** Builds the immutable render model snapshot for `renderMissionConsoleHtml`. */
export function buildMissionViewModel(params: {
  readonly state: MissionConsoleState;
  readonly realBasePath: string;
  readonly networkProof: MissionNetworkProof;
  readonly activeRole: RolePerspectiveId;
  readonly rolePerspectiveOpen: boolean;
  readonly layout: ResolvedDisplayLayout;
  readonly dogfood: DogfoodDrawerState;
  readonly tour: GuidedTourState;
}): MissionConsoleModel {
  const { state, realBasePath, networkProof, activeRole, rolePerspectiveOpen, layout, dogfood, tour } = params;
  const browserPathname = typeof location !== 'undefined'
    ? `${location.pathname}${location.hash}`
    : buildEnclaveBrowserPath(realBasePath, state.enclave.id);
  const { simulatedBase, assetUrl } = resolveMissionEnclaveUrls(state.enclave);

  return {
    enclave: state.enclave, enclaveViewMode: state.enclaveViewMode, boundaryVerdicts: state.boundaryVerdicts,
    resolvedBasePath: simulatedBase, browserPathname, assetUrl, versionSha: state.versionSha, networkProof,
    previewUnlocked: state.previewUnlocked, activeSourceId: state.activeSourceId, activeClipLabel: state.activeClipLabel,
    hasLoadedLocalFile: Boolean(state.activeObjectUrl), isPlaying: state.isPlaying, isMuted: state.isMuted,
    markers: state.markers, calcEnclaves: state.calcEnclaves, calcReleasesPerMonth: state.calcReleasesPerMonth,
    activeRole, rolePerspectiveOpen, layout, dogfood, tour,
  };
}

/** Stamps initial hash-prefixed enclave route if the browser URL has no enclave segment yet. */
export function ensureInitialEnclaveRoute(realBasePath: string, enclaveId: string): void {
  if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
    if (typeof location !== 'undefined' && !`${location.pathname}${location.hash}`.includes('/enclave/')) {
      history.replaceState({ enclaveId }, '', buildEnclaveBrowserPath(realBasePath, enclaveId));
    }
  }
}

/** Resolves simulated base path and live asset URL for the active enclave profile. */
export function resolveMissionEnclaveUrls(enclave: EnclaveTargetProfile): {
  readonly simulatedBase: string;
  readonly assetUrl: string;
} {
  const simulatedBase = resolveBasePath({
    runtimeGlobal: { location: { protocol: enclave.protocol, pathname: enclave.pathname } },
    mountPatterns: [/^\/(?:dev-nipr|govcloud\/previews\/pr-\d+|scif-enclave\/ops-v4)/],
  });
  const assetUrl = resolveStaticAssetUrl('assets/mission-console.js', {
    basePath: simulatedBase,
    runtimeGlobal: { location: { protocol: enclave.protocol, pathname: enclave.pathname } },
  });
  return { simulatedBase, assetUrl };
}

/** Returns the default NIPR enclave profile safely. */
export function getDefaultEnclave(): EnclaveTargetProfile {
  const first = ENCLAVE_PROFILES[0];
  if (!first) throw new Error('ENCLAVE_PROFILES must contain at least one profile');
  return first;
}

/** Creates initial mutable Mission Console state from the current URL and reduced-motion preference. */
export function createInitialMissionState(): MissionConsoleState {
  const currentUrl = typeof location !== 'undefined' ? `${location.pathname}${location.hash}` : '';
  const initialEnclave = ENCLAVE_PROFILES.find((p) => currentUrl.includes(`/enclave/${p.id}`)) ?? getDefaultEnclave();
  const initialClipLabel = FMV_SOURCE_TABS[0]?.label ?? 'EO Daylight Gimbal (Offline 24fps)';

  return {
    enclave: initialEnclave,
    enclaveViewMode: currentUrl.includes('/enclave/') ? 'single-enclave' : 'sky-high-matrix',
    boundaryVerdicts: [],
    previewUnlocked: false,
    versionSha: 'loading version.json...',
    activeSourceId: 'eo-daylight',
    activeClipLabel: initialClipLabel,
    activeObjectUrl: null,
    simTimeSec: 0,
    playbackRate: 1,
    isPlaying: !prefersReducedMotion(),
    isMuted: false,
    calcEnclaves: 4,
    calcReleasesPerMonth: 8,
    markers: [],
  };
}

/** Creates initial pending network proof state for `/defense/`. */
export function createInitialMissionProof(): MissionNetworkProof {
  return {
    brokenUrl: '/assets/mission-console.js',
    brokenHttpStatus: 'probing...',
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
}

/** Fetches the stamped `version.json` commit SHA for the Mission Console mount. */
export function fetchMissionVersionSha(realBasePath: string, onResolved: (sha: string) => void): void {
  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      onResolved(d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-ato-sha');
    })
    .catch(() => {
      onResolved('offline-airgap-sha');
    });
}
