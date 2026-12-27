import { createClientRouter } from '@build-once-spa/client-router';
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
import { INSTITUTION_MOUNTS, SYNTHETIC_INTAKE_CASES, type InstitutionMountProfile } from './portalData.ts';
import { bindMobileDrawer, bindPortalCalculator, bindRovingTablists } from './portalInteractions.ts';
import { renderClinicalPortalHtml } from './portalRender.ts';
import { CLINICAL_PORTAL_STYLES } from './portalStyles.ts';

export { renderClinicalPortalHtml, type PortalViewModel } from './portalRender.ts';

/** Builds declarative institution mount routes for the shared client router. */
function buildPortalRoutes(): ReadonlyArray<{ readonly path: string; readonly view: InstitutionMountProfile['id'] }> {
  return INSTITUTION_MOUNTS.map((mount) => ({ path: `${mount.mountPrefix}/cases`, view: mount.id }));
}

/** Boots the regulated clinical portal with shared router URLs, live SHA-256 probes, and Sky-High -> Isolated ABAC testing. */
export function mountClinicalPortal(rootEl: HTMLElement | null): void {
  if (!rootEl) return;

  ensureHeadStylesheet('clinical-portal-styles', CLINICAL_PORTAL_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;

  const router = createClientRouter({
    routes: buildPortalRoutes(),
    historyMode: 'history',
  });

  const realBasePath = router.basePath;
  const calcState = { calcTenants: 4, calcSeats: 10 };
  const state: PortalControllerState = {
    activeMount: detectInitialMount(router.resolveCurrent().path),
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

    const browserPathname = router.getCurrent().href ?? buildLiveBrowserPath(realBasePath, state.activeMount.mountPrefix);
    const simulatedRouter = createClientRouter({
      runtimeGlobal: { location: { protocol: 'https:', pathname: `${state.activeMount.mountPrefix}/cases` } },
      mountPatterns: [/^\/(?:hospital-north|clinic-west|enclave\/mission-ops|previews\/pr-\d+)/],
    });
    const simulatedBase = simulatedRouter.basePath;
    const assetUrl = simulatedRouter.resolveAsset('assets/clinical-portal.js');

    rootEl.innerHTML = renderClinicalPortalHtml({
      activeMount: state.activeMount, resolvedBasePath: simulatedBase, browserPathname, assetUrl,
      previewUnlocked: state.previewUnlocked, abacViewMode: state.abacViewMode,
      activePrincipal: state.activePrincipal, versionSha, cases: state.cases, auditLog: state.auditLog,
      suiteSummary: state.suiteSummary, networkProof, calcTenants: calcState.calcTenants, calcSeats: calcState.calcSeats,
      activeRole, rolePerspectiveOpen, layout: displayCtrl.getLayout(), dogfood, tour,
    });

    bindPortalActionControls(rootEl, state, router, () => {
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

  if (!router.getCurrent().path.includes(state.activeMount.mountPrefix)) {
    router.navigate(`${state.activeMount.mountPrefix}/cases`, { replace: true });
  }

  render();
  void refreshProbe();
  fetchPortalVersionSha(realBasePath, (sha) => { versionSha = sha; render(); });
}

if (typeof document !== 'undefined') {
  mountClinicalPortal(document.getElementById('portal-root'));
}
