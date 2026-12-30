import { createSpaBootPipeline } from '@build-once-spa/app-boot';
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
} from '#shared';
import { runLiveBuildOnceProbe, type LiveNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { bindPortalActionControls, buildLiveBrowserPath } from '../routes/cases/portalActionBindings.ts';
import { createPortalProbeController } from '../routes/cases/portalProbeAction.ts';
import {
  createInitialPortalProof,
  createInitialPortalState,
  createPortalRouter,
  detectInitialMount,
  fetchPortalVersionSha,
  getDefaultMount,
  resolveSimulatedMountUrls,
} from './portalAppHelpers.ts';
import { bindMobileDrawer, bindPortalCalculator, bindRovingTablists } from '../components/portalInteractions.ts';
import { renderClinicalPortalHtml } from './portalRender.ts';
import { CLINICAL_PORTAL_STYLES } from '../shared/styles/portalStyles.ts';

export { renderClinicalPortalHtml, type PortalViewModel } from './portalRender.ts';
export { createPortalRouter } from './portalAppHelpers.ts';

/** Creates the deterministic 7-phase boot pipeline for the regulated clinical portal. */
export const createPortalBootPipeline = (rootEl: HTMLElement) => {
  return createSpaBootPipeline({
    env: () => {
      ensureHeadStylesheet('demo-cinema-tokens', DEMO_CINEMA_TOKEN_STYLES);
      ensureHeadStylesheet('clinical-portal-styles', CLINICAL_PORTAL_STYLES);
      applyDemoTheme(resolveInitialDemoTheme());
      return {
        displayCtrl: bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext()),
        dogfood: createInitialDogfoodState(),
        tour: createGuidedTourState(),
      };
    },
    prepare: () => ({
      activeRole: resolveInitialDemoLens(),
      rolePerspectiveOpen: false,
      calcState: { calcTenants: 4, calcSeats: 10 },
      versionSha: 'loading version.json...',
      pendingFocusSelector: '',
    }),
    services: () => {
      const router = createPortalRouter();
      const realBasePath = router.basePath;
      const resolvedRoute = router.navigate(router.resolveCurrent().path, { replace: true });
      const state = createInitialPortalState(detectInitialMount(resolvedRoute.path));

      let networkProof: LiveNetworkProof = createInitialPortalProof(realBasePath);
      const probeController = createPortalProbeController({
        rootEl,
        runProbe: () => runLiveBuildOnceProbe(realBasePath, '/assets/clinical-portal.js', 'assets/clinical-portal.js'),
        onProof: (proof) => { networkProof = proof; },
      });
      return { router, realBasePath, state, probeController, getNetworkProof: () => networkProof };
    },
    mount: ({ env, prepared, services, onDispose }) => {
      if (!env || !prepared || !services) throw new Error('Portal boot context is incomplete');
      const { displayCtrl, dogfood, tour } = env;
      const { router, realBasePath, state, probeController, getNetworkProof } = services;
      const renderCleanups: Array<() => void> = [];
      const flushCleanups = (): void => { while (renderCleanups.length > 0) renderCleanups.pop()?.(); };
      onDispose(flushCleanups);

      const render = (): void => {
        flushCleanups();
        const browserPathname = router.getCurrent().href ?? buildLiveBrowserPath(realBasePath, state.activeMount.mountPrefix);
        const { resolvedBasePath, assetUrl } = resolveSimulatedMountUrls(state.activeMount.mountPrefix);

        rootEl.innerHTML = renderClinicalPortalHtml({
          activeMount: state.activeMount, resolvedBasePath, browserPathname, assetUrl,
          previewUnlocked: state.previewUnlocked, abacViewMode: state.abacViewMode,
          activePrincipal: state.activePrincipal, versionSha: prepared.versionSha, cases: state.cases,
          auditLog: state.auditLog, suiteSummary: state.suiteSummary, suiteRunStamp: state.suiteRunStamp,
          probeStatus: probeController.getStatus(), networkProof: getNetworkProof(),
          calcTenants: prepared.calcState.calcTenants, calcSeats: prepared.calcState.calcSeats,
          activeRole: prepared.activeRole, rolePerspectiveOpen: prepared.rolePerspectiveOpen,
          layout: displayCtrl.getLayout(), dogfood, tour,
        });

        bindPortalActionControls(rootEl, state, router, () => {
          if (state.activeMount.id !== getDefaultMount().id) markTourStepComplete(tour, 'switch-mount');
          if (state.suiteSummary) markTourStepComplete(tour, 'run-7-probe');
          render();
        }, probeController.refresh);
        bindPortalCalculator(rootEl, prepared.calcState);
        bindGuidedTourBar(rootEl, tour, render);

        bindRolePerspectiveTabs(
          rootEl,
          (nextRole) => { prepared.activeRole = nextRole; markTourStepComplete(tour, 'switch-role'); render(); },
          (sel) => { prepared.pendingFocusSelector = sel; },
          (open) => { prepared.rolePerspectiveOpen = open; },
        );
        bindInPageSectionNav(rootEl);
        attachDemoGlossary(rootEl, CLINICAL_GLOSSARY);
        bindRovingTablists(rootEl, (sel) => { prepared.pendingFocusSelector = sel; });

        renderCleanups.push(
          bindMobileDrawer(rootEl),
          bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render),
          bindDemoDevToolsDock(rootEl, { appLabel: 'Clinical Portal', route: state.activeMount.mountPrefix }),
          bindDemoThemeToggle(rootEl),
        );
        if (prepared.pendingFocusSelector) {
          rootEl.querySelector<HTMLElement>(prepared.pendingFocusSelector)?.focus();
          prepared.pendingFocusSelector = '';
        }
      };

      render();
      return { render };
    },
    start: ({ prepared, services }) => {
      if (!prepared || !services) return;
      void services.probeController.refresh(null);
      fetchPortalVersionSha(services.realBasePath, (sha) => {
        prepared.versionSha = sha;
        const el = rootEl.querySelector('#probe-version-sha');
        if (el) el.textContent = sha;
      });
    },
  });
};

/** Boots the regulated clinical portal with shared router URLs, live SHA-256 probes, and Sky-High -> Isolated ABAC testing. */
export const mountClinicalPortal = async (rootEl: HTMLElement | null): Promise<void> => {
  if (!rootEl) return;
  await createPortalBootPipeline(rootEl).boot();
};
