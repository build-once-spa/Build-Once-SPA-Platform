import { MISSION_ICONS } from '#mission/components/missionInteractions';
import {
  enterElementFullscreen,
  exitDocumentFullscreen,
  isDocumentFullscreen,
  readDroppedFile,
} from './fmvFullscreen.ts';
import type { MissionConsoleState } from './fmvTelemetry.ts';

/** Callbacks invoked by the Cinema HUD controller for playback, seeking, markers, and local drop. */
export interface MissionHudActions {
  readonly togglePlay: () => void;
  readonly seekDelta: (deltaSec: number) => void;
  readonly stepFrame: (deltaFrames: number) => void;
  readonly toggleMute: () => void;
  readonly tagAnomaly: () => void;
  readonly loadFile: (file: File | undefined) => void;
}

const isEditableEventTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

const isTablistFocus = (target: EventTarget | null): boolean => {
  return target instanceof HTMLElement && Boolean(target.closest('[role="tablist"]'));
};

/** Wires auto-hiding HUD (3s idle), fullscreen + double-click, viewport drag-drop, and guarded shortcuts. */
export const bindMissionHudController = (
  rootEl: HTMLElement,
  state: MissionConsoleState,
  actions: MissionHudActions,
): () => void => {
  const viewport = rootEl.querySelector<HTMLElement>('#fmv-viewport');
  const hud = rootEl.querySelector<HTMLElement>('.fmv-hud');
  const fsBtn = rootEl.querySelector<HTMLButtonElement>('#btn-fs');
  if (!viewport) return () => { };

  let idleTimer = 0;
  let hoveringHud = false;

  const clearIdle = (): void => {
    if (idleTimer) window.clearTimeout(idleTimer);
    idleTimer = 0;
  };

  const wakeHud = (): void => {
    viewport.classList.remove('hud-idle');
    clearIdle();
    if (!state.isPlaying || hoveringHud) return;

    idleTimer = window.setTimeout(() => {
      if (state.isPlaying && !hoveringHud && !hud?.contains(document.activeElement)) {
        viewport.classList.add('hud-idle');
      }
    }, 3000);
  };

  const syncFsButton = (): void => {
    if (!fsBtn) return;
    const active = isDocumentFullscreen();
    fsBtn.setAttribute('aria-pressed', String(active));
    fsBtn.innerHTML = active ? MISSION_ICONS['exitFullscreen'] ?? '' : MISSION_ICONS['fullscreen'] ?? '';
  };

  const toggleFullscreen = (): void => {
    wakeHud();
    if (isDocumentFullscreen()) exitDocumentFullscreen();
    else enterElementFullscreen(viewport);
  };

  fsBtn?.addEventListener('click', toggleFullscreen);
  viewport.addEventListener('dblclick', (e) => {
    if (e.target instanceof HTMLElement && e.target.closest('.fmv-hud')) return;
    toggleFullscreen();
  });

  viewport.addEventListener('pointermove', wakeHud);
  viewport.addEventListener('pointerdown', wakeHud);
  viewport.addEventListener('focusin', wakeHud);
  hud?.addEventListener('pointerenter', () => {
    hoveringHud = true;
    wakeHud();
  });
  hud?.addEventListener('pointerleave', () => {
    hoveringHud = false;
    wakeHud();
  });

  viewport.addEventListener('dragover', (e) => {
    e.preventDefault();
    viewport.classList.add('drag-active');
  });
  viewport.addEventListener('dragleave', () => viewport.classList.remove('drag-active'));
  viewport.addEventListener('drop', (e) => {
    e.preventDefault();
    viewport.classList.remove('drag-active');
    actions.loadFile(readDroppedFile(e));
  });

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey || isEditableEventTarget(e.target)) return;

    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') {
      if (k === ' ' && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      wakeHud();
      actions.togglePlay();
    } else if (e.key === 'ArrowLeft' && !isTablistFocus(e.target)) {
      e.preventDefault();
      wakeHud();
      actions.seekDelta(-5);
    } else if (e.key === 'ArrowRight' && !isTablistFocus(e.target)) {
      e.preventDefault();
      wakeHud();
      actions.seekDelta(5);
    } else if (e.key === ',') {
      e.preventDefault();
      wakeHud();
      actions.stepFrame(-1);
    } else if (e.key === '.') {
      e.preventDefault();
      wakeHud();
      actions.stepFrame(1);
    } else if (k === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (k === 'm') {
      e.preventDefault();
      wakeHud();
      actions.toggleMute();
    } else if (k === 'b') {
      e.preventDefault();
      wakeHud();
      actions.tagAnomaly();
    }
  };

  document.addEventListener('fullscreenchange', syncFsButton);
  window.addEventListener('keydown', onKeyDown);
  wakeHud();

  return () => {
    clearIdle();
    document.removeEventListener('fullscreenchange', syncFsButton);
    window.removeEventListener('keydown', onKeyDown);
  };
};
