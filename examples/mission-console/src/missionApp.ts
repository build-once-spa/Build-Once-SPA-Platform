import { resolveBasePath, resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import {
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
} from '../../shared/index.ts';
import { drawFmvSensorFrame } from './fmvCanvasRenderer.ts';
import { runMissionNetworkProbe, type MissionNetworkProof } from './liveNetworkProof.ts';
import { bindMissionEnclaveActions, bindRoiCalculator, buildEnclaveBrowserPath } from './missionActionBindings.ts';
import { bindFmvTransport, updateTelemetryDom, type MissionConsoleState } from './missionControls.ts';
import { ENCLAVE_PROFILES, FMV_DURATION_SEC, FMV_SOURCE_TABS } from './missionData.ts';
import { MISSION_GLOSSARY_DICT } from './missionGlossary.ts';
import { bindMissionDrawerAndEscape, bindMissionRovingTablists } from './missionInteractions.ts';
import { renderMissionConsoleHtml } from './missionRender.ts';
import { MISSION_CONSOLE_STYLES } from './missionStyles.ts';

function createInitialState(): MissionConsoleState {
  const currentUrl = typeof location !== 'undefined' ? `${location.pathname}${location.hash}` : '';
  const initialEnclave = ENCLAVE_PROFILES.find((p) => currentUrl.includes(`/enclave/${p.id}`)) ?? ENCLAVE_PROFILES[0]!;
  const prefersReducedMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  return {
    enclave: initialEnclave, enclaveViewMode: currentUrl.includes('/enclave/') ? 'single-enclave' : 'sky-high-matrix',
    boundaryVerdicts: [], previewUnlocked: false, versionSha: 'loading version.json...',
    activeSourceId: 'eo-daylight', activeClipLabel: FMV_SOURCE_TABS[0]!.label, activeObjectUrl: null,
    simTimeSec: 0, playbackRate: 1, isPlaying: !prefersReducedMotion, isMuted: false,
    calcEnclaves: 4, calcReleasesPerMonth: 8, markers: [],
  };
}

/** Mounts the interactive mission console with Sky-High 4-Enclave Overview, real URLs, live SHA-256 probe & EO/IR gimbal. */
export function mountMissionConsole(rootEl: HTMLElement | null): void {
  if (!rootEl) return;

  ensureHeadStylesheet('mission-console-styles', MISSION_CONSOLE_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;

  const state = createInitialState();
  const realBasePath = resolveBasePath();
  let rafId = 0;
  let lastTickMs = 0;

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => {};
  let cleanupDogfood: () => void = () => {};
  let cleanupFmvHud: () => void = () => {};
  let cleanupTheme: () => void = () => {};
  let networkProof: MissionNetworkProof = {
    brokenUrl: '/assets/mission-console.js', brokenHttpStatus: 'probing...',
    liveHttpStatus: 'probing...', liveBytes: 0, liveSha256: 'computing...',
  };

  const stopLoop = (): void => {
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    rafId = 0;
  };

  const render = (): void => {
    stopLoop();
    cleanupDrawer();
    cleanupDogfood();
    cleanupFmvHud();
    cleanupTheme();

    const browserPathname = typeof location !== 'undefined'
      ? `${location.pathname}${location.hash}`
      : buildEnclaveBrowserPath(realBasePath, state.enclave.id);
    const simulatedBase = resolveBasePath({
      runtimeGlobal: { location: { protocol: state.enclave.protocol, pathname: state.enclave.pathname } },
      mountPatterns: [/^\/(?:dev-nipr|govcloud\/previews\/pr-\d+|scif-enclave\/ops-v4)/],
    });
    const assetUrl = resolveStaticAssetUrl('assets/mission-console.js', {
      basePath: simulatedBase,
      runtimeGlobal: { location: { protocol: state.enclave.protocol, pathname: state.enclave.pathname } },
    });

    rootEl.innerHTML = renderMissionConsoleHtml({
      enclave: state.enclave, enclaveViewMode: state.enclaveViewMode, boundaryVerdicts: state.boundaryVerdicts,
      resolvedBasePath: simulatedBase, browserPathname, assetUrl, versionSha: state.versionSha, networkProof,
      previewUnlocked: state.previewUnlocked, activeSourceId: state.activeSourceId, activeClipLabel: state.activeClipLabel,
      hasLoadedLocalFile: Boolean(state.activeObjectUrl),
      isPlaying: state.isPlaying, isMuted: state.isMuted, markers: state.markers, calcEnclaves: state.calcEnclaves, calcReleasesPerMonth: state.calcReleasesPerMonth,
      activeRole, rolePerspectiveOpen, layout: displayCtrl.getLayout(), dogfood, tour,
    });

    const canvas = rootEl.querySelector('#fmv-canvas') as HTMLCanvasElement | null;
    const ctx = canvas?.getContext?.('2d') ?? null;
    const video = rootEl.querySelector('#fmv-video') as HTMLVideoElement | null;
    const isLocal = state.activeSourceId === 'local-file';

    const paintFrame = (): void => {
      const t = isLocal && video ? video.currentTime || 0 : state.simTimeSec;
      const dur = isLocal && video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FMV_DURATION_SEC;
      if (!isLocal && ctx && canvas) {
        drawFmvSensorFrame(ctx, canvas.width, canvas.height, t, state.activeSourceId === 'flir-thermal' ? 'flir-thermal' : 'eo-daylight');
      }
      updateTelemetryDom(rootEl, t, dur);
    };

    const tick = (nowMs: number): void => {
      if (!isLocal && state.isPlaying) {
        const dt = lastTickMs ? Math.min(0.1, (nowMs - lastTickMs) / 1000) : 0;
        state.simTimeSec = (state.simTimeSec + dt * state.playbackRate) % FMV_DURATION_SEC;
        paintFrame();
      }
      lastTickMs = nowMs;
      if (!isLocal && state.isPlaying && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
    };

    if (isLocal && video && state.activeObjectUrl) {
      video.src = state.activeObjectUrl;
      video.playbackRate = state.playbackRate;
      video.muted = state.isMuted;
      video.addEventListener('timeupdate', paintFrame);
      video.addEventListener('seeked', paintFrame);
      video.addEventListener('loadedmetadata', paintFrame);
    }

    const seekTo = (nextSec: number): void => {
      const maxDur = isLocal && video && Number.isFinite(video.duration) && video.duration > 0 ? video.duration : FMV_DURATION_SEC;
      const clamped = Math.max(0, Math.min(maxDur, nextSec));
      if (isLocal && video) video.currentTime = clamped;
      else state.simTimeSec = clamped;
      paintFrame();
    };

    bindMissionEnclaveActions(rootEl, state, realBasePath, () => {
      if (state.boundaryVerdicts.length > 0) markTourStepComplete(tour, 'audit-enclaves');
      if (state.enclave.id !== ENCLAVE_PROFILES[0]!.id) markTourStepComplete(tour, 'promote-enclave');
      if (state.activeSourceId !== 'eo-daylight') markTourStepComplete(tour, 'switch-sensor');
      render();
    });
    cleanupFmvHud = bindFmvTransport(rootEl, state, video, seekTo, render);
    bindRoiCalculator(rootEl, state);
    bindGuidedTourBar(rootEl, tour, render);

    const onRoleChange = (nextRole: RolePerspectiveId): void => { activeRole = nextRole; render(); };
    bindRolePerspectiveTabs(
      rootEl,
      onRoleChange,
      (sel) => { pendingFocusSelector = sel; },
      (open) => { rolePerspectiveOpen = open; },
    );
    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, MISSION_GLOSSARY_DICT);
    bindMissionRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });

    cleanupDrawer = bindMissionDrawerAndEscape(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupTheme = bindDemoThemeToggle(rootEl);
    paintFrame();

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }

    if (!isLocal && state.isPlaying && typeof requestAnimationFrame === 'function') {
      lastTickMs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
    if (typeof location !== 'undefined' && !`${location.pathname}${location.hash}`.includes('/enclave/')) {
      history.replaceState({ enclaveId: state.enclave.id }, '', buildEnclaveBrowserPath(realBasePath, state.enclave.id));
    }
  }

  render();
  void runMissionNetworkProbe(realBasePath).then((p) => { networkProof = p; render(); });

  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      state.versionSha = d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-ato-sha';
      render();
    })
    .catch(() => { state.versionSha = 'offline-airgap-sha'; render(); });
}

if (typeof document !== 'undefined') {
  mountMissionConsole(document.getElementById('mission-root'));
}
