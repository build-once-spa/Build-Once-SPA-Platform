import { createMissionRouter } from './missionRouter.ts';
import {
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
import {
  attachLocalVideoListeners, bindFmvTransport, drawFmvSensorFrame,
  getActiveFmvDuration, resolveFmvMediaElements, updateTelemetryDom,
} from '../features/fmv/index.ts';
import { runMissionNetworkProbe, type MissionNetworkProof } from '../shared/api/liveNetworkProof.ts';
import { bindMissionEnclaveActions, bindRoiCalculator } from './missionActionBindings.ts';
import {
  buildMissionViewModel, createInitialMissionProof, createInitialMissionState,
  ensureInitialEnclaveRoute, fetchMissionVersionSha, getDefaultEnclave,
} from './missionAppHelpers.ts';
import { MISSION_GLOSSARY_DICT } from '../shared/data/missionGlossary.ts';
import { bindMissionDrawerAndEscape, bindMissionRovingTablists } from '../components/missionInteractions.ts';
import { renderMissionConsoleHtml } from './missionRender.ts';
import { MISSION_CONSOLE_STYLES } from './missionStyles.ts';

/** Mounts the interactive mission console with Sky-High 4-Enclave Overview, real URLs, live SHA-256 probe & EO/IR gimbal. */
export const mountMissionConsole = (rootEl: HTMLElement | null): void => {
  if (!rootEl) return;

  ensureHeadStylesheet('demo-cinema-tokens', DEMO_CINEMA_TOKEN_STYLES);
  ensureHeadStylesheet('mission-console-styles', MISSION_CONSOLE_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  const router = createMissionRouter();
  const state = createInitialMissionState(router);
  const realBasePath = router.basePath;

  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;
  let rafId = 0;
  let lastTickMs = 0;

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => { };
  let cleanupDogfood: () => void = () => { };
  let cleanupDevTools: () => void = () => { };
  let cleanupFmvHud: () => void = () => { };
  let cleanupTheme: () => void = () => { };

  let networkProof: MissionNetworkProof = createInitialMissionProof();

  const stopLoop = (): void => {
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    rafId = 0;
  };

  const render = (): void => {
    stopLoop();
    cleanupDrawer();
    cleanupDogfood();
    cleanupDevTools();
    cleanupFmvHud();
    cleanupTheme();

    rootEl.innerHTML = renderMissionConsoleHtml(buildMissionViewModel({
      state, realBasePath, networkProof, activeRole, rolePerspectiveOpen, layout: displayCtrl.getLayout(), dogfood, tour, router,
    }));

    const { canvas, ctx, video } = resolveFmvMediaElements(rootEl);
    const isLocal = state.activeSourceId === 'local-file';

    const paintFrame = (): void => {
      const t = isLocal && video ? video.currentTime || 0 : state.simTimeSec;
      const dur = getActiveFmvDuration(isLocal, video);
      if (!isLocal && ctx && canvas) drawFmvSensorFrame(ctx, canvas.width, canvas.height, t, state.activeSourceId === 'flir-thermal' ? 'flir-thermal' : 'eo-daylight');
      updateTelemetryDom(rootEl, t, dur);
    };

    const tick = (nowMs: number): void => {
      if (!isLocal && state.isPlaying) {
        const dt = lastTickMs ? Math.min(0.1, (nowMs - lastTickMs) / 1000) : 0;
        state.simTimeSec = (state.simTimeSec + dt * state.playbackRate) % getActiveFmvDuration(false, null);
        paintFrame();
      }
      lastTickMs = nowMs;
      if (!isLocal && state.isPlaying && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
    };

    if (isLocal && video && state.activeObjectUrl) {
      video.src = state.activeObjectUrl;
      attachLocalVideoListeners(video, state.playbackRate, state.isMuted, paintFrame);
    }

    const seekTo = (nextSec: number): void => {
      const clamped = Math.max(0, Math.min(getActiveFmvDuration(isLocal, video), nextSec));
      if (isLocal && video) video.currentTime = clamped;
      else state.simTimeSec = clamped;
      paintFrame();
    };

    bindMissionEnclaveActions(rootEl, state, router, () => {
      if (state.boundaryVerdicts.length > 0) markTourStepComplete(tour, 'audit-enclaves');
      if (state.enclave.id !== getDefaultEnclave().id) markTourStepComplete(tour, 'promote-enclave');
      if (state.activeSourceId !== 'eo-daylight') markTourStepComplete(tour, 'switch-sensor');
      render();
    });

    cleanupFmvHud = bindFmvTransport(rootEl, state, video, seekTo, render);
    bindRoiCalculator(rootEl, state);
    bindGuidedTourBar(rootEl, tour, render);

    bindRolePerspectiveTabs(rootEl, (nextRole) => {
      activeRole = nextRole;
      render();
    }, (sel) => { pendingFocusSelector = sel; }, (open) => { rolePerspectiveOpen = open; });
    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, MISSION_GLOSSARY_DICT);
    bindMissionRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });

    cleanupDrawer = bindMissionDrawerAndEscape(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupDevTools = bindDemoDevToolsDock(rootEl, { appLabel: 'Mission Console', route: '/defense/' });
    cleanupTheme = bindDemoThemeToggle(rootEl);
    paintFrame();

    if (pendingFocusSelector) {
      rootEl.querySelector<HTMLElement>(pendingFocusSelector)?.focus();
      pendingFocusSelector = '';
    }
    if (!isLocal && state.isPlaying && typeof requestAnimationFrame === 'function') {
      lastTickMs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  ensureInitialEnclaveRoute(realBasePath, state.enclave.id, router);
  render();
  void runMissionNetworkProbe(realBasePath).then((p) => {
    networkProof = p;
    render();
  });
  fetchMissionVersionSha(realBasePath, (sha) => {
    state.versionSha = sha;
    render();
  });
};
