import { createClientRouter } from '@build-once-spa/client-router';
import {
  CLINICAL_GLOSSARY,
  DEMO_CINEMA_TOKEN_STYLES,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
  bindDemoDevToolsDock,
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
import { runLiveBuildOnceProbe, type LiveNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { bindPortalActionControls, buildLiveBrowserPath } from '../routes/cases/portalActionBindings.ts';
import { createPortalProbeController } from '../routes/cases/portalProbeAction.ts';
import {
  createInitialPortalProof,
  createInitialPortalState,
  detectInitialMount,
  fetchPortalVersionSha,
  getDefaultMount,
} from './portalAppHelpers.ts';
import { INSTITUTION_MOUNTS, type InstitutionMountProfile } from '../shared/data/portalData.ts';
import { bindMobileDrawer, bindPortalCalculator, bindRovingTablists } from '../components/portalInteractions.ts';
import { renderClinicalPortalHtml } from './portalRender.ts';
import { CLINICAL_PORTAL_STYLES } from '../shared/styles/portalStyles.ts';

export { renderClinicalPortalHtml, type PortalViewModel } from './portalRender.ts';

/** Builds declarative institution mount routes for the shared client router. */
const buildPortalRoutes = (): ReadonlyArray<{ readonly path: string; readonly view: InstitutionMountProfile['id'] }> => {
  return INSTITUTION_MOUNTS.map((mount) => ({ path: `${mount.mountPrefix}/cases`, view: mount.id }));
};

/** Boots the regulated clinical portal with shared router URLs, live SHA-256 probes, and Sky-High -> Isolated ABAC testing. */
export const mountClinicalPortal = (rootEl: HTMLElement | null): void => {
  if (!rootEl) return;

  ensureHeadStylesheet('demo-cinema-tokens', DEMO_CINEMA_TOKEN_STYLES);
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
  const state = createInitialPortalState(detectInitialMount(router.resolveCurrent().path));

  let versionSha = 'loading version.json...';
  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => {};
  let cleanupDogfood: () => void = () => {};
  let cleanupDevTools: () => void = () => {};
  let cleanupTheme: () => void = () => {};

  let networkProof: LiveNetworkProof = createInitialPortalProof(realBasePath);
  const probeController = createPortalProbeController({
    rootEl,
    runProbe: () => runLiveBuildOnceProbe(realBasePath, '/assets/clinical-portal.js', 'assets/clinical-portal.js'),
    onProof: (proof) => { networkProof = proof; },
  });

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupDevTools();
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
      suiteSummary: state.suiteSummary, suiteRunStamp: state.suiteRunStamp,
      probeStatus: probeController.getStatus(), networkProof,
      calcTenants: calcState.calcTenants, calcSeats: calcState.calcSeats,
      activeRole, rolePerspectiveOpen, layout: displayCtrl.getLayout(), dogfood, tour,
    });

    bindPortalActionControls(rootEl, state, router, () => {
      if (state.activeMount.id !== getDefaultMount().id) markTourStepComplete(tour, 'switch-mount');
      if (state.suiteSummary) markTourStepComplete(tour, 'run-7-probe');
      render();
    }, probeController.refresh);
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
    cleanupDevTools = bindDemoDevToolsDock(rootEl, { appLabel: 'Clinical Portal', route: state.activeMount.mountPrefix });
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  if (!router.getCurrent().path.includes(state.activeMount.mountPrefix)) {
    router.navigate(`${state.activeMount.mountPrefix}/cases`, { replace: true });
  }

  render();
  void probeController.refresh(null);
  fetchPortalVersionSha(realBasePath, (sha) => {
    versionSha = sha;
    const el = rootEl.querySelector('#probe-version-sha');
    if (el) el.textContent = sha;
  });
};
