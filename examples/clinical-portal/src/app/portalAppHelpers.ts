import { resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import { createActionRunState } from '#shared';
import { getPrincipalByIndex } from '../features/abac/index.ts';
import type { PortalControllerState } from '../routes/cases/portalActionBindings.ts';
import type { LiveNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { INSTITUTION_MOUNTS, SYNTHETIC_INTAKE_CASES, type InstitutionMountProfile } from '../shared/data/portalData.ts';

/** Returns the default hospital mount profile safely. */
export function getDefaultMount(): InstitutionMountProfile {
  const first = INSTITUTION_MOUNTS[0];
  if (!first) throw new Error('INSTITUTION_MOUNTS must contain at least one mount profile');
  return first;
}

/** Resolves the initial institutional mount matching the current browser pathname. */
export function detectInitialMount(pathname: string): InstitutionMountProfile {
  return INSTITUTION_MOUNTS.find((m) => pathname.includes(m.mountPrefix)) ?? getDefaultMount();
}

/** Creates the initial pending live fetch() + SHA-256 verification state. */
export function createInitialPortalProof(realBasePath: string): LiveNetworkProof {
  return {
    status: 'running',
    brokenUrl: '/assets/clinical-portal.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/clinical-portal.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };
}

/** Creates the initial interactive portal controller state including shared suite run feedback. */
export function createInitialPortalState(activeMount: InstitutionMountProfile): PortalControllerState {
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
}

/** Fetches the stamped `version.json` commit SHA for the Clinical Portal mount. */
export function fetchPortalVersionSha(realBasePath: string, onResolved: (sha: string) => void): void {
  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      onResolved(d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-build-once-sha');
    })
    .catch(() => {
      onResolved('offline-airgap-bundle');
    });
}
