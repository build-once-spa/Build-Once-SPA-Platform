import {
  DEFAULT_VERSION_LOADING_LABEL,
  fetchVersionManifest,
  formatVersionSummary,
} from '@build-once-spa/runtime-base-path';
import type { ClientRouter } from '@build-once-spa/client-router';
import {
  createActionRunState,
  prefersReducedMotion,
  type DogfoodDrawerState,
  type GuidedTourState,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '#shared';
import type { MissionConsoleState } from '../features/fmv/index.ts';
import type { MissionNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { FMV_SOURCE_TABS } from '../shared/data/missionCatalog.ts';
import { ENCLAVE_PROFILES, type EnclaveTargetProfile } from '../shared/data/missionData.ts';
import {
  buildMissionEnclaveHref,
  createMissionRouter,
  type MissionRouteView,
} from './missionRouter.ts';
import type { MissionConsoleModel } from './missionRender.ts';

/** Builds the immutable render model snapshot for `renderMissionConsoleHtml`. */
export const buildMissionViewModel = (params: {
  readonly state: MissionConsoleState;
  readonly realBasePath: string;
  readonly networkProof: MissionNetworkProof;
  readonly activeRole: RolePerspectiveId;
  readonly rolePerspectiveOpen: boolean;
  readonly layout: ResolvedDisplayLayout;
  readonly dogfood: DogfoodDrawerState;
  readonly tour: GuidedTourState;
  readonly router?: ClientRouter<MissionRouteView>;
}): MissionConsoleModel => {
  const { state, realBasePath, networkProof, activeRole, rolePerspectiveOpen, layout, dogfood, tour, router } = params;
  const browserPathname = router?.getCurrent().href ??
    buildMissionEnclaveHref(state.enclave.id, { override: realBasePath });
  const { simulatedBase, assetUrl } = resolveMissionEnclaveUrls(state.enclave);

  return {
    enclave: state.enclave, enclaveViewMode: state.enclaveViewMode, boundaryVerdicts: state.boundaryVerdicts,
    resolvedBasePath: simulatedBase, browserPathname, assetUrl, versionSha: state.versionSha, networkProof,
    previewUnlocked: state.previewUnlocked, activeSourceId: state.activeSourceId, activeClipLabel: state.activeClipLabel,
    hasLoadedLocalFile: Boolean(state.activeObjectUrl), isPlaying: state.isPlaying, isMuted: state.isMuted,
    markers: state.markers, calcEnclaves: state.calcEnclaves, calcReleasesPerMonth: state.calcReleasesPerMonth,
    auditRunStamp: state.auditRunStamp, activeRole, rolePerspectiveOpen, layout, dogfood, tour,
  };
};

/** Stamps the initial hash-prefixed enclave route through the shared router when not already on one. */
export const ensureInitialEnclaveRoute = (
  realBasePath: string,
  enclaveId: string,
  activeRouter?: ClientRouter<MissionRouteView>,
): void => {
  const router = activeRouter ?? createMissionRouter({ override: realBasePath });
  const current = router.resolveCurrent();
  if (current.matched?.view === 'single-enclave') return;

  router.navigate(`/enclave/${encodeURIComponent(enclaveId)}`, { replace: true });
};

/** Resolves simulated base path and live asset URL for the active enclave profile. */
export const resolveMissionEnclaveUrls = (enclave: EnclaveTargetProfile): {
  readonly simulatedBase: string;
  readonly assetUrl: string;
} => {
  const simulatedRouter = createMissionRouter({
    runtimeGlobal: { location: { protocol: enclave.protocol, pathname: enclave.pathname } },
    mountPatterns: [/^\/(?:dev-nipr|govcloud\/previews\/pr-\d+|scif-enclave\/ops-v4)/],
  });
  return {
    simulatedBase: simulatedRouter.basePath,
    assetUrl: simulatedRouter.resolveAsset('assets/mission-console.js'),
  };
};

/** Returns the default NIPR enclave profile safely. */
export const getDefaultEnclave = (): EnclaveTargetProfile => {
  const first = ENCLAVE_PROFILES[0];
  if (!first) throw new Error('ENCLAVE_PROFILES must contain at least one profile');
  return first;
};

/** Creates initial mutable Mission Console state from the resolved route and reduced-motion preference. */
export const createInitialMissionState = (
  activeRouter?: ClientRouter<MissionRouteView>,
): MissionConsoleState => {
  const router = activeRouter ?? createMissionRouter();
  const current = router.resolveCurrent();
  const isEnclaveRoute = current.matched?.view === 'single-enclave';
  const routeEnclaveId = isEnclaveRoute ? current.params['id'] : undefined;
  const initialEnclave = ENCLAVE_PROFILES.find((p) => p.id === routeEnclaveId) ?? getDefaultEnclave();
  const initialClipLabel = FMV_SOURCE_TABS[0]?.label ?? 'EO Daylight Gimbal (Offline 24fps)';

  return {
    enclave: initialEnclave,
    enclaveViewMode: isEnclaveRoute ? 'single-enclave' : 'sky-high-matrix',
    boundaryVerdicts: [],
    previewUnlocked: false,
    versionSha: DEFAULT_VERSION_LOADING_LABEL,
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
    auditRunState: createActionRunState(),
    auditRunStamp: null,
  };
};

/** Creates initial pending network proof state for `/defense/`. */
export const createInitialMissionProof = (): MissionNetworkProof => {
  return {
    brokenUrl: '/assets/mission-console.js',
    brokenHttpStatus: 'probing...',
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
};

/** Fetches the stamped `version.json` commit SHA for the Mission Console mount. */
export const fetchMissionVersionSha = (realBasePath: string, onResolved: (sha: string) => void): void => {
  void fetchVersionManifest({ basePath: realBasePath })
    .then((manifest) => onResolved(formatVersionSummary(manifest, 'local-ato-sha')));
};
