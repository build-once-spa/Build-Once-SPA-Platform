import type { ClientRouter } from '@build-once-spa/client-router';
import { evaluateEnclaveBoundaryProbe } from '../features/enclave-audit/index.ts';
import type { MissionConsoleState } from '../features/fmv/index.ts';
import { FMV_SOURCE_TABS } from '../shared/data/missionCatalog.ts';
import { ENCLAVE_PROFILES, computeDefenseRoi } from '../shared/data/missionData.ts';
import { runMissionEnclaveAudit } from './missionAuditAction.ts';
import { buildMissionEnclaveHref, type MissionRouteView } from './missionRouter.ts';

/** Builds a hash-prefixed enclave route anchored to the active host base path. */
export const buildEnclaveBrowserPath = (realBasePath: string, enclaveId: string): string => {
  return buildMissionEnclaveHref(enclaveId, { override: realBasePath });
};

/** Wires enclave view toggles, promotion stages, security boundary probes, and FMV source tabs. */
export const bindMissionEnclaveActions = (
  rootEl: HTMLElement,
  state: MissionConsoleState,
  router: Pick<ClientRouter<MissionRouteView>, 'navigate'>,
  render: () => void,
): void => {
  const pushEnclaveUrl = (enclaveId: string): void => {
    router.navigate(`/enclave/${encodeURIComponent(enclaveId)}`);
  };

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-enclave-view]').forEach((b) => {
    b.addEventListener('click', () => {
      state.enclaveViewMode = b.dataset['enclaveView'] === 'single-enclave' ? 'single-enclave' : 'sky-high-matrix';
      render();
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-enclave-id]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = ENCLAVE_PROFILES.find((p) => p.id === b.dataset['enclaveId']);
      if (!next) return;

      state.enclave = next;
      state.enclaveViewMode = 'single-enclave';
      pushEnclaveUrl(next.id);
      render();
    });
  });

  rootEl.querySelector('#btn-promote-next')?.addEventListener('click', () => {
    const idx = ENCLAVE_PROFILES.findIndex((p) => p.id === state.enclave.id);
    const next = ENCLAVE_PROFILES[(idx + 1) % ENCLAVE_PROFILES.length];
    if (!next) return;

    state.enclave = next;
    state.enclaveViewMode = 'single-enclave';
    pushEnclaveUrl(state.enclave.id);
    render();
  });

  const runAllAudit = (triggerId: string): void => {
    void runMissionEnclaveAudit({
      rootEl,
      state,
      render,
      triggerId,
      scrollSelector: '#enclave-audit-results',
    });
  };

  rootEl.querySelector('#btn-audit-all-enclaves')?.addEventListener('click', () => runAllAudit('btn-audit-all-enclaves'));
  rootEl.querySelector('#btn-cold-start-audit')?.addEventListener('click', () => runAllAudit('btn-cold-start-audit'));

  rootEl.querySelector('#btn-probe-enclave-boundary')?.addEventListener('click', () => {
    const probe = state.enclave.previewGate
      ? 'unauthenticated-access'
      : state.enclave.id === 'airgap-scif' || state.enclave.id === 'test-stand-file'
        ? 'external-cdn-egress'
        : 'same-sha-load';
    state.boundaryVerdicts = [
      evaluateEnclaveBoundaryProbe(state.enclave, probe, state.previewUnlocked),
      ...state.boundaryVerdicts,
    ].slice(0, 6);
    render();
  });

  rootEl.querySelector('#btn-unlock-gov')?.addEventListener('click', () => {
    state.previewUnlocked = true;
    render();
  });

  rootEl.querySelectorAll<HTMLButtonElement>('button[data-fmv-source]').forEach((b) => {
    b.addEventListener('click', () => {
      const tab = FMV_SOURCE_TABS.find((t) => t.id === b.dataset['fmvSource']);
      if (!tab) return;

      state.activeSourceId = tab.id;
      state.activeClipLabel = tab.id === 'local-file' && state.activeObjectUrl ? state.activeClipLabel : tab.label;
      render();
    });
  });
};

/** Wires the interactive enclave ROI sliders to recompute avoided rebuilds and engineering savings. */
export const bindRoiCalculator = (rootEl: HTMLElement, state: MissionConsoleState): void => {
  const recalc = (): void => {
    const roi = computeDefenseRoi(state.calcEnclaves, state.calcReleasesPerMonth);
    const set = (id: string, val: string): void => {
      const el = rootEl.querySelector(id);
      if (el) el.textContent = val;
    };

    set('#calc-enclaves-val', String(state.calcEnclaves));
    set('#calc-releases-val', String(state.calcReleasesPerMonth));
    set('#calc-rebuilds', `${roi.avoidedRebuildsYr} rebuilds/yr avoided`);

    set('#calc-hours', `${roi.savedHoursYr} hrs/yr (blended eng + ATO review)`);
    set('#calc-dollars', `$${roi.savedDollarsYr.toLocaleString()}/yr (@ $135/hr blended)`);
    rootEl.querySelector('#calc-enclaves')?.setAttribute('aria-valuetext', `${state.calcEnclaves} target enclaves (range 2 to 8)`);
    rootEl.querySelector('#calc-releases')?.setAttribute('aria-valuetext', `${state.calcReleasesPerMonth} releases per month (range 2 to 24)`);
  };

  rootEl.querySelector('#calc-enclaves')?.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    state.calcEnclaves = Number(e.target.value) || 4;
    recalc();
  });

  rootEl.querySelector('#calc-releases')?.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    state.calcReleasesPerMonth = Number(e.target.value) || 8;
    recalc();
  });
};
