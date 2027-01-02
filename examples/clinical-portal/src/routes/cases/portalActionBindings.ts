import { createClientRouter, type ClientRouter } from '@build-once-spa/client-router';
import type { ActionFocusTarget } from '#shared';
import {
  ABAC_PRINCIPALS,
  evaluateAbacAccess,
  getPrincipalByIndex,
  type AbacPrincipalProfile,
} from '#portal/features/abac/index';
import { INSTITUTION_MOUNTS, type InstitutionMountProfile, type SyntheticIntakeCase } from '#portal/shared/data/portalData';
import { runPortalBoundarySuite, type PortalSuiteRunState } from './portalSuiteAction.ts';

/** Mutable interactive state managed by `mountClinicalPortal` and bound DOM controllers. */
export interface PortalControllerState extends PortalSuiteRunState {
  activeMount: InstitutionMountProfile;
  previewUnlocked: boolean;
  abacViewMode: 'sky-high-admin' | 'isolated-role';
  activePrincipal: AbacPrincipalProfile;
}

const findPrincipalForSite = (siteId: string): AbacPrincipalProfile => {
  return ABAC_PRINCIPALS.find((p) => p.siteId === siteId) ?? getPrincipalByIndex(1);
};

/** Builds a browser subpath URL anchored to the active host base path via the shared router. */
export const buildLiveBrowserPath = (realBasePath: string, mountPrefix: string): string => {
  const router = createClientRouter({ override: realBasePath, historyMode: 'history' });
  return router.resolveHref(`${mountPrefix}/cases`);
};

/** Binds mount switcher, ABAC role/probe actions, preview unlock, and boundary suite triggers. */
export const bindPortalActionControls = (
  rootEl: HTMLElement,
  state: PortalControllerState,
  router: Pick<ClientRouter, 'navigate'>,
  render: () => void,
  refreshProbe: (focusTarget?: ActionFocusTarget) => Promise<unknown>,
): void => {
  rootEl.querySelectorAll<HTMLButtonElement>('button[data-mount-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = INSTITUTION_MOUNTS.find((m) => m.id === btn.dataset['mountId']);
      if (!next) return;

      state.activeMount = next;
      if (state.abacViewMode === 'isolated-role') state.activePrincipal = findPrincipalForSite(next.id);
      router.navigate(`${next.mountPrefix}/cases`);

      render();
      rootEl.querySelector<HTMLElement>(`button[data-mount-id="${next.id}"]`)?.focus({ preventScroll: true });
      void refreshProbe(null);
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-abac-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset['abacView'] === 'isolated-role' ? 'isolated-role' : 'sky-high-admin';
      state.abacViewMode = mode;
      state.activePrincipal =
        mode === 'sky-high-admin'
          ? getPrincipalByIndex(0)
          : state.activePrincipal.id === 'super-admin'
            ? findPrincipalForSite(state.activeMount.id)
            : state.activePrincipal;
      render();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-impersonate-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = ABAC_PRINCIPALS.find((p) => p.id === btn.dataset['impersonateId']);
      if (!picked) return;

      state.activePrincipal = picked;
      state.abacViewMode = picked.id === 'super-admin' ? 'sky-high-admin' : 'isolated-role';
      render();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-probe-case]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = state.cases.find((c) => c.caseId === btn.dataset['probeCase']);
      const action = btn.dataset['probeAction'] === 'UpdateStatus' ? 'UpdateStatus' : 'GetItem';
      if (!target) return;

      const decision = evaluateAbacAccess(state.activePrincipal, target, action);
      if (decision.allowed && action === 'UpdateStatus') {
        state.cases = state.cases.map((c) =>
          c.caseId === target.caseId ? {
            ...c,
            status: 'completed',
            slaLabel: `Approved by ${state.activePrincipal.label}`,
          } : c,
        );
      }

      state.auditLog = [decision, ...state.auditLog].slice(0, 12);
      render();
    });
  });

  rootEl.querySelector('#btn-add-case')?.addEventListener('click', () => {
    const targetSite = state.activeMount.id;
    const candidate: SyntheticIntakeCase = {
      caseId: `CASE-${3000 + state.cases.length}`, institutionId: targetSite, group: state.activePrincipal.group,
      program: `New Tenant-Scoped Intake (${state.activePrincipal.label})`, coordinator: state.activePrincipal.label,
      status: 'ready', slaLabel: 'Just created · Partition-scoped',
    };

    const decision = evaluateAbacAccess(state.activePrincipal, candidate, 'PutItem');
    if (decision.allowed) state.cases = [candidate, ...state.cases];
    state.auditLog = [decision, ...state.auditLog].slice(0, 12);
    render();
  });

  const runBoundarySuite = (triggerId: string): void => {
    const suiteButtonLabel =
      state.abacViewMode === 'isolated-role' ? 'Run Full 7-Probe Boundary Suite' : 'Run Full Boundary Verification Suite (7 Probes)';
    void runPortalBoundarySuite({
      rootEl,
      state,
      render,
      triggerId,
      scrollSelector: '#abac-audit-panel',
      suiteButtonLabel,
    });
  };

  rootEl.querySelector('#btn-run-boundary-suite')?.addEventListener('click', () => runBoundarySuite('btn-run-boundary-suite'));
  rootEl.querySelector('#btn-cold-start-proof')?.addEventListener('click', () => runBoundarySuite('btn-cold-start-proof'));
  rootEl.querySelector('#btn-run-probe')?.addEventListener('click', () => { void refreshProbe(); });
  rootEl.querySelector('#btn-unlock-preview')?.addEventListener('click', () => {
    state.previewUnlocked = true;
    render();
  });
  rootEl.querySelector('#btn-lock-preview')?.addEventListener('click', () => {
    state.previewUnlocked = false;
    render();
  });
};
