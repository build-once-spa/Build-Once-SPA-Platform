import { formatTimecode } from '@openwebclient/ui-player';
import type { ActionRunStamp, ActionRunState } from '#shared';
import type { EnclaveBoundaryVerdict } from '../enclave-audit/index.ts';
import {
  FMV_DURATION_SEC,
  FMV_FPS,
  computeTelemetryAtTime,
  type EnclaveTargetProfile,
  type FmvSourceTab,
} from '#mission/shared/data/missionData';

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
  auditRunState: ActionRunState;
  auditRunStamp: ActionRunStamp | null;
}

/** Updates synchronized telemetry DOM fields, Cinema HUD timecode, and timeline scrubber. */
export const updateTelemetryDom = (rootEl: HTMLElement, timeSec: number, durationSec = 120): void => {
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

  const scrub = rootEl.querySelector('#fmv-scrubber');
  if (scrub instanceof HTMLInputElement && Number.isFinite(timeSec)) {
    scrub.max = String(safeDur);
    scrub.value = String(Math.min(safeDur, Math.max(0, timeSec)));
    scrub.setAttribute('aria-valuetext', `${timeSec.toFixed(2)} seconds of ${safeDur.toFixed(2)} seconds (frame ${m.frameNum} at ${FMV_FPS} fps)`);
  }
};

/** Resolves the FMV canvas, 2D context, and HTML5 video elements safely from the root container. */
export const resolveFmvMediaElements = (rootEl: HTMLElement): {
  readonly canvas: HTMLCanvasElement | null;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly video: HTMLVideoElement | null;
} => {
  const canvasEl = rootEl.querySelector('#fmv-canvas');
  const canvas = canvasEl instanceof HTMLCanvasElement ? canvasEl : null;
  const ctx = canvas?.getContext?.('2d') ?? null;
  const videoEl = rootEl.querySelector('#fmv-video');
  const video = videoEl instanceof HTMLVideoElement ? videoEl : null;
  return { canvas, ctx, video };
};

/** Computes the active FMV clip duration in seconds, falling back to `FMV_DURATION_SEC`. */
export const getActiveFmvDuration = (isLocal: boolean, video: HTMLVideoElement | null): number => {
  if (isLocal && video && Number.isFinite(video.duration) && video.duration > 0) {
    return video.duration;
  }
  return FMV_DURATION_SEC;
};

/** Attaches local `<video>` playback rate, mute state, and frame-paint listeners. */
export const attachLocalVideoListeners = (
  video: HTMLVideoElement,
  playbackRate: number,
  isMuted: boolean,
  paintFrame: () => void,
): void => {
  video.playbackRate = playbackRate;
  video.muted = isMuted;
  video.addEventListener('timeupdate', paintFrame);
  video.addEventListener('seeked', paintFrame);
  video.addEventListener('loadedmetadata', paintFrame);
};
