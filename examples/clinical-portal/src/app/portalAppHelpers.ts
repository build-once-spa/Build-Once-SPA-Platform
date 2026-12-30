import {
  createClientRouter,
  type ClientRouter,
  type CreateClientRouterOptions,
} from '@build-once-spa/client-router';
import {
  fetchVersionManifest,
  formatVersionSummary,
  resolveStaticAssetUrl,
} from '@build-once-spa/runtime-base-path';
import { createActionRunState } from '#shared';
import { getPrincipalByIndex } from '../features/abac/index.ts';
import type { PortalControllerState } from '../routes/cases/portalActionBindings.ts';
import type { LiveNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { INSTITUTION_MOUNTS, SYNTHETIC_INTAKE_CASES, type InstitutionMountProfile } from '../shared/data/portalData.ts';

/** Returns the default hospital mount profile safely. */
export const getDefaultMount = (): InstitutionMountProfile => {
  const first = INSTITUTION_MOUNTS[0];
  if (!first) throw new Error('INSTITUTION_MOUNTS must contain at least one mount profile');
  return first;
};

/** Resolves the initial institutional mount matching the current browser pathname. */
export const detectInitialMount = (pathname: string): InstitutionMountProfile => {
  return INSTITUTION_MOUNTS.find((m) => pathname.includes(m.mountPrefix)) ?? getDefaultMount();
};

/** Creates the initial pending live fetch() + SHA-256 verification state. */
export const createInitialPortalProof = (realBasePath: string): LiveNetworkProof => {
  return {
    status: 'running',
    brokenUrl: '/assets/clinical-portal.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/clinical-portal.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
};

/** Creates the initial interactive portal controller state including shared suite run feedback. */
export const createInitialPortalState = (activeMount: InstitutionMountProfile): PortalControllerState => {
  return {
    activeMount,
    previewUnlocked: false,
    abacViewMode: 'sky-high-admin',
    activePrincipal: getPrincipalByIndex(0),
    suiteSummary: '',
    cases: [...SYNTHETIC_INTAKE_CASES],
    auditLog: [],
    suiteRunState: createActionRunState(),
    suiteRunStamp: null,
  };
};

/** Fetches the stamped `version.json` commit SHA for the Clinical Portal mount. */
export const fetchPortalVersionSha = (realBasePath: string, onResolved: (sha: string) => void): void => {
  void fetchVersionManifest({ basePath: realBasePath })
    .then((manifest) => onResolved(formatVersionSummary(manifest, 'local-build-once-sha')));
};

/** Creates the clinical portal router with a declarative `beforeNavigate` mount guard. */
export const createPortalRouter = (
  runtimeGlobal?: CreateClientRouterOptions<InstitutionMountProfile['id']>['runtimeGlobal'],
): ClientRouter<InstitutionMountProfile['id']> => {
  return createClientRouter({
    routes: INSTITUTION_MOUNTS.map((mount) => ({ path: `${mount.mountPrefix}/cases`, view: mount.id })),
    historyMode: 'history',
    ...(runtimeGlobal !== undefined ? { runtimeGlobal } : {}),
    beforeNavigate: ({ to }) => {
      const targetMount = detectInitialMount(to.path);
      return to.path.includes(targetMount.mountPrefix) ? undefined : `${targetMount.mountPrefix}/cases`;
    },
  });
};

/** Resolves simulated base-path and asset URL for the selected institutional mount card. */
export const resolveSimulatedMountUrls = (
  mountPrefix: string,
): { readonly resolvedBasePath: string; readonly assetUrl: string } => {
  const simulatedRouter = createClientRouter({
    runtimeGlobal: { location: { protocol: 'https:', pathname: `${mountPrefix}/cases` } },
    mountPatterns: [/^\/(?:hospital-north|clinic-west|enclave\/mission-ops|previews\/pr-\d+)/],
  });
  return {
    resolvedBasePath: simulatedRouter.basePath,
    assetUrl: simulatedRouter.resolveAsset('assets/clinical-portal.js'),
  };
};
