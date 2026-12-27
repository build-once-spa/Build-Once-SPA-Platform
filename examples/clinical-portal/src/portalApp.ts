import { resolveBasePath, resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import {
  CLINICAL_GLOSSARY,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
  bindDemoThemeToggle,
  bindGuidedTourBar,
  bindInPageSectionNav,
  bindLayoutDogfoodDrawer,
  bindRolePerspectiveTabs,
  createGuidedTourState,
  createInitialDogfoodState,
  detectDisplayDeviceContext,
  ensureHeadStylesheet,
  markTourStepComplete,
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
  type RolePerspectiveId,
} from '#shared';
import { getPrincipalByIndex } from './abac/index.ts';
import { runLiveBuildOnceProbe, type LiveNetworkProof } from './liveNetworkProof.ts';
import { bindPortalActionControls, buildLiveBrowserPath, type PortalControllerState } from './portalActionBindings.ts';
import {
  createInitialPortalProof,
  detectInitialMount,
  fetchPortalVersionSha,
  getDefaultMount,
} from './portalAppHelpers.ts';
import { SYNTHETIC_INTAKE_CASES } from './portalData.ts';
import { bindMobileDrawer, bindPortalCalculator, bindRovingTablists } from './portalInteractions.ts';
import { renderClinicalPortalHtml } from './portalRender.ts';
import { CLINICAL_PORTAL_STYLES } from './portalStyles.ts';

export { renderClinicalPortalHtml, type PortalViewModel } from './portalRender.ts';

/** Boots the regulated clinical portal with real history.pushState URLs, live SHA-256 probes, and Sky-High -> Isolated ABAC testing. */
export function mountClinicalPortal(rootEl: HTMLElement | null): void {
  if (!rootEl) return;

  ensureHeadStylesheet('clinical-portal-styles', CLINICAL_PORTAL_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;

  const realBasePath = resolveBasePath();
  const calcState = { calcTenants: 4, calcSeats: 10 };
  const state: PortalControllerState = {
    activeMount: detectInitialMount(typeof location !== 'undefined' ? location.pathname : ''),
    previewUnlocked: false,
    abacViewMode: 'sky-high-admin',
    activePrincipal: getPrincipalByIndex(0),
    suiteSummary: '',
    cases: [...SYNTHETIC_INTAKE_CASES],
    auditLog: [],
  };

  let versionSha = 'loading version.json...';
  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => {};
  let cleanupDogfood: () => void = () => {};
  let cleanupTheme: () => void = () => {};
  let networkProof: LiveNetworkProof = createInitialPortalProof(realBasePath);

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupTheme();

    const browserPathname = typeof location !== 'undefined' ? location.pathname : buildLiveBrowserPath(realBasePath, state.activeMount.mountPrefix);
    const simulatedBase = resolveBasePath({
      runtimeGlobal: { location: { protocol: 'https:', pathname: `${state.activeMount.mountPrefix}/cases` } },
      mountPatterns: [/^\/(?:hospital-north|clinic-west|enclave\/mission-ops|previews\/pr-\d+)/],
    });
    const assetUrl = resolveStaticAssetUrl('assets/clinical-portal.js', { basePath: simulatedBase });

    rootEl.innerHTML = renderClinicalPortalHtml({
      activeMount: state.activeMount, resolvedBasePath: simulatedBase, browserPathname, assetUrl,
      previewUnlocked: state.previewUnlocked, abacViewMode: state.abacViewMode,
      activePrincipal: state.activePrincipal, versionSha, cases: state.cases, auditLog: state.auditLog,
      suiteSummary: state.suiteSummary, networkProof, calcTenants: calcState.calcTenants, calcSeats: calcState.calcSeats,
      activeRole, rolePerspectiveOpen, layout: displayCtrl.getLayout(), dogfood, tour,
    });

    bindPortalActionControls(rootEl, state, realBasePath, () => {
      if (state.activeMount.id !== getDefaultMount().id) markTourStepComplete(tour, 'switch-mount');
      if (state.suiteSummary) markTourStepComplete(tour, 'run-7-probe');
      render();
    }, refreshProbe);
    bindPortalCalculator(rootEl, calcState);
    bindGuidedTourBar(rootEl, tour, render);

    bindRolePerspectiveTabs(
      rootEl,
      (nextRole) => { activeRole = nextRole; markTourStepComplete(tour, 'switch-role'); render(); },
      (sel) => { pendingFocusSelector = sel; },
      (open) => { rolePerspectiveOpen = open; },
    );

    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, CLINICAL_GLOSSARY);
    bindRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });

    cleanupDrawer = bindMobileDrawer(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  const refreshProbe = async (): Promise<void> => {
    networkProof = await runLiveBuildOnceProbe(realBasePath, '/assets/clinical-portal.js', 'assets/clinical-portal.js');
    render();
  };

  if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
    if (typeof location !== 'undefined' && !location.pathname.includes(state.activeMount.mountPrefix)) {
      history.replaceState({ mountId: state.activeMount.id }, '', buildLiveBrowserPath(realBasePath, state.activeMount.mountPrefix));
    }
  }

  render();
  void refreshProbe();
  fetchPortalVersionSha(realBasePath, (sha) => { versionSha = sha; render(); });
}

if (typeof document !== 'undefined') {
  mountClinicalPortal(document.getElementById('portal-root'));
}
