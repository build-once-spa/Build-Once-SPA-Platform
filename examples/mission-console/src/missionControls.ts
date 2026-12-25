import { formatTimecode } from '@openwebclient/ui-player';
import type { EnclaveBoundaryVerdict } from './enclaveAudit.ts';
import { FMV_FPS, computeTelemetryAtTime, type EnclaveTargetProfile, type FmvSourceTab } from './missionData.ts';
import { bindMissionHudController } from './missionHudController.ts';

/** Mutable runtime state shared between the mission console shell and its interactive controllers. */
export interface MissionConsoleState {
  enclave: EnclaveTargetProfile;
  enclaveViewMode: 'sky-high-matrix' | 'single-enclave';
  boundaryVerdicts: Array<EnclaveBoundaryVerdict>;
  previewUnlocked: boolean;
  versionSha: string;
  activeSourceId: FmvSourceTab['id'];
  activeClipLabel: string;
  activeObjectUrl: string | null;
  simTimeSec: number;
  playbackRate: number;
  isPlaying: boolean;
  isMuted: boolean;
  calcEnclaves: number;
  calcReleasesPerMonth: number;
  markers: Array<{ timeSec: number; note: string }>;
}

/** Updates synchronized telemetry DOM fields, Cinema HUD timecode, and timeline scrubber. */
export function updateTelemetryDom(rootEl: HTMLElement, timeSec: number, durationSec = 120): void {
  const m = computeTelemetryAtTime(timeSec);
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 120;
  const set = (id: string, val: string): void => {
    const el = rootEl.querySelector(id);
    if (el) el.textContent = val;
  };

  set('#t-alt', `${m.altitudeFt.toLocaleString()} ft`);
  set('#t-spd', `${m.airspeedKts} kts`);
  set('#t-att', `${m.pitchDeg}° / ${m.rollDeg}°`);
  set('#t-frame', `#${m.frameNum} (${FMV_FPS}fps)`);
  set('#fmv-timecode', `${formatTimecode(timeSec)} / ${formatTimecode(safeDur)} · #${m.frameNum}`);

  const scrub = rootEl.querySelector('#fmv-scrubber') as HTMLInputElement | null;
  if (scrub && Number.isFinite(timeSec)) {
    scrub.max = String(safeDur);
    scrub.value = String(Math.min(safeDur, Math.max(0, timeSec)));
    scrub.setAttribute('aria-valuetext', `${timeSec.toFixed(2)} seconds of ${safeDur.toFixed(2)} seconds (frame ${m.frameNum} at ${FMV_FPS} fps)`);
  }
}

/** Wires Cinema HUD playback, frame-stepping, speed, mute, fullscreen, markers, and local file input. */
export function bindFmvTransport(
  rootEl: HTMLElement,
  state: MissionConsoleState,
  video: HTMLVideoElement | null,
  seekTo: (nextSec: number) => void,
  render: () => void,
): () => void {
  const isLocal = state.activeSourceId === 'local-file';
  const isLocalUnloaded = (): boolean => state.activeSourceId === 'local-file' && !state.activeObjectUrl;
  const currentSec = (): number => (isLocal && video ? video.currentTime : state.simTimeSec);

  const renderMarkers = (): void => {
    const host = rootEl.querySelector('#marker-list');
    if (!host || state.markers.length === 0) return;

    host.innerHTML = state.markers
      .map((mk, i) => `<button type="button" data-mk-idx="${i}">Marker ${mk.timeSec.toFixed(1)}s</button>`)
      .join('');

    host.querySelectorAll<HTMLButtonElement>('button[data-mk-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        const mk = state.markers[Number(b.dataset['mkIdx'])];
        if (mk) seekTo(mk.timeSec);
      });
    });
  };

  const loadLocalFile = (file: File | undefined): void => {
    if (!file) return;

    if (state.activeObjectUrl) URL.revokeObjectURL(state.activeObjectUrl);
    state.activeObjectUrl = URL.createObjectURL(file);
    state.activeSourceId = 'local-file';

    state.activeClipLabel = `Local File: ${file.name}`;
    state.isPlaying = true;
    render();
  };

  const togglePlay = (): void => {
    if (isLocalUnloaded()) return;

    state.isPlaying = !state.isPlaying;
    if (isLocal && video) {
      if (state.isPlaying) void video.play().catch(() => { /* ignore autoplay restriction */ });
      else video.pause();
    }
    render();
  };

  const stepFrame = (deltaFrames: number): void => {
    if (isLocalUnloaded()) return;

    state.isPlaying = false;
    if (isLocal && video) video.pause();
    seekTo(currentSec() + deltaFrames / FMV_FPS);
  };

  const toggleMute = (): void => {
    if (isLocalUnloaded()) return;

    state.isMuted = !state.isMuted;
    if (video) video.muted = state.isMuted;
    render();
  };

  const tagAnomaly = (): void => {
    if (isLocalUnloaded()) return;

    const t = currentSec();
    state.markers.push({ timeSec: t, note: `Frame #${Math.floor(t * FMV_FPS)}` });
    renderMarkers();
  };

  const rateSel = rootEl.querySelector('#fmv-rate') as HTMLSelectElement | null;
  if (rateSel) rateSel.value = String(state.playbackRate);
  rateSel?.addEventListener('change', () => {
    state.playbackRate = Number(rateSel.value) || 1;
    if (video) video.playbackRate = state.playbackRate;
  });

  rootEl.querySelector('#btn-play-toggle')?.addEventListener('click', togglePlay);
  rootEl.querySelector('#btn-frame-back')?.addEventListener('click', () => stepFrame(-1));
  rootEl.querySelector('#btn-frame-fwd')?.addEventListener('click', () => stepFrame(1));
  rootEl.querySelector('#btn-jump-back')?.addEventListener('click', () => {
    if (!isLocalUnloaded()) seekTo(currentSec() - 5);
  });

  rootEl.querySelector('#btn-jump-fwd')?.addEventListener('click', () => {
    if (!isLocalUnloaded()) seekTo(currentSec() + 5);
  });
  rootEl.querySelector('#btn-mute-toggle')?.addEventListener('click', toggleMute);
  rootEl.querySelector('#fmv-scrubber')?.addEventListener('input', (e) => {
    if (!isLocalUnloaded()) seekTo(Number((e.target as HTMLInputElement).value));
  });
  rootEl.querySelector('#btn-add-marker')?.addEventListener('click', tagAnomaly);

  rootEl.querySelector('#btn-export-markers')?.addEventListener('click', () => {
    const payload = JSON.stringify({ source: state.activeClipLabel, markers: state.markers }, null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    a.download = 'fmv-debrief-markers.json';
    a.click();
  });

  const fileInput = rootEl.querySelector('#fmv-file-input') as HTMLInputElement | null;
  rootEl.querySelector('#btn-local-fmv')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    loadLocalFile(fileInput.files?.[0]);
    fileInput.value = '';
  });

  renderMarkers();
  return bindMissionHudController(rootEl, state, {
    togglePlay,
    seekDelta: (delta) => {
      if (!isLocalUnloaded()) seekTo(currentSec() + delta);
    },
    stepFrame,
    toggleMute,
    tagAnomaly,
    loadFile: loadLocalFile,
  });
}
