import { escapeHtml as esc } from '#shared';
import { FMV_SOURCE_TABS } from '#mission/shared/data/missionCatalog';
import {
  FMV_DURATION_SEC,
  FMV_FPS,
  FMV_FRAME_STEP_SEC,
  computeTelemetryAtTime,
} from '#mission/shared/data/missionData';
import { MISSION_ICONS } from '#mission/components/missionInteractions';
import { resolveFmvLabel, type FmvTranslator } from './fmvCopy.ts';

const formatDurationClock = (totalSec: number): string => {
  const safe = Math.max(0, Math.round(totalSec));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};

/** Narrow view-model contract required by the FMV console renderer. */
export interface FmvConsoleViewModel {
  readonly activeSourceId: 'eo-daylight' | 'flir-thermal' | 'local-file';
  readonly activeClipLabel: string;
  readonly hasLoadedLocalFile?: boolean;
  readonly isPlaying: boolean;
  readonly isMuted?: boolean;
  readonly markers: ReadonlyArray<{ timeSec: number; note: string }>;
}

/** Renders the Cinema-parity zero-iframe Flight-Test FMV player with integrated floating overlay HUD & fullscreen. */
export const renderFmvConsoleSection = (vm: FmvConsoleViewModel, t?: FmvTranslator): string => {
  const isLocal = vm.activeSourceId === 'local-file';
  const isLocalEmpty = isLocal && !vm.hasLoadedLocalFile;
  const isMuted = Boolean(vm.isMuted);
  const initialTelemetry = computeTelemetryAtTime(0);
  const durationLabel = formatDurationClock(FMV_DURATION_SEC);
  const lockAttrs = isLocalEmpty
    ? ' disabled aria-disabled="true" title="Load a local video file to enable playback, scrubbing, and frame-stepping"'
    : '';

  return `
    <section class="panel" id="fmv-console" aria-label="${resolveFmvLabel('fmv.sectionAria', t)}">
      <h2>2. Flight-Test / FMV Video &amp; Synchronized Telemetry Console (Zero Iframe · 100% Offline Capable)</h2>
      <div class="btn-row" role="tablist" aria-label="${resolveFmvLabel('fmv.sensorTablistAria', t)}">
        ${FMV_SOURCE_TABS.map((t) => {
          const on = t.id === vm.activeSourceId;
          return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-fmv-source="${esc(t.id)}">${esc(t.label)}</button>`;
        }).join('')}
        <button type="button" class="secondary-cta" id="btn-local-fmv">${resolveFmvLabel('fmv.browseLocalBtn', t)}</button>
        <input id="fmv-file-input" type="file" accept="video/*,.mkv,.mp4,.webm,.mov" style="display:none;" />
      </div>
      <div class="fmv-grid">
        <div class="fmv-stage">
          <div id="fmv-viewport" class="viewport" tabindex="0" aria-label="${resolveFmvLabel('fmv.viewportAria', t)}">
            <canvas id="fmv-canvas" width="640" height="360" class="${isLocal ? 'hidden' : ''}"></canvas>
            <video id="fmv-video" playsinline class="${isLocal ? '' : 'hidden'}"></video>
            ${
              isLocalEmpty
                ? '<div id="fmv-empty-state" class="fmv-empty-state" role="status"><strong>No local flight-test video loaded</strong><span>Click <em>Browse Local File</em> above or drop an <code>.mp4 / .webm / .mov / .mkv</code> onto this viewport (100% offline, zero upload).</span></div>'
                : ''
            }
            <div class="fmv-top-pill">
              <span class="fmv-top-badge"><span class="fmv-live-dot" aria-hidden="true"></span><span>${esc(vm.activeClipLabel)}</span></span>
              <span class="fmv-kbd-hint">Space · ←/→ · ,/. · F</span>
            </div>
            <div class="fmv-hud" role="group" aria-label="${resolveFmvLabel('fmv.controlsGroupAria', t)}">
              <div class="fmv-hud-scrub-row">
                <input id="fmv-scrubber" class="scrubber fmv-hud-scrubber" type="range" min="0" max="${FMV_DURATION_SEC}" step="${FMV_FRAME_STEP_SEC}" value="0" aria-label="${resolveFmvLabel('fmv.scrubberAria', t)}" aria-valuetext="0.00 seconds of ${FMV_DURATION_SEC} seconds (frame ${initialTelemetry.frameNum} at ${FMV_FPS} fps)"${lockAttrs} />
                <span id="fmv-timecode" class="fmv-timecode">${isLocalEmpty ? '00:00 / 00:00 · Idle' : `00:00 / ${durationLabel} · #${initialTelemetry.frameNum} @ ${FMV_FPS}fps`}</span>
              </div>
              <div class="fmv-hud-controls">
                <div class="fmv-hud-group">
                  <button type="button" class="fmv-hud-btn primary" id="btn-play-toggle" aria-label="${resolveFmvLabel(vm.isPlaying ? 'fmv.pauseAria' : 'fmv.playAria', t)}" title="${resolveFmvLabel(vm.isPlaying ? 'fmv.pauseTitle' : 'fmv.playTitle', t)}"${lockAttrs}>${vm.isPlaying ? MISSION_ICONS['pause'] : MISSION_ICONS['play']}</button>
                  <button type="button" class="fmv-hud-btn" id="btn-jump-back" aria-label="${resolveFmvLabel('fmv.jumpBackAria', t)}" title="-5s (←)"${lockAttrs}>-5s</button>
                  <button type="button" class="fmv-hud-btn" id="btn-jump-fwd" aria-label="${resolveFmvLabel('fmv.jumpFwdAria', t)}" title="+5s (→)"${lockAttrs}>+5s</button>
                  <button type="button" class="fmv-hud-btn" id="btn-frame-back" aria-label="${resolveFmvLabel('fmv.frameBackAria', t)}" title="Step back 1 frame (,)"${lockAttrs}>-1f</button>
                  <button type="button" class="fmv-hud-btn" id="btn-frame-fwd" aria-label="${resolveFmvLabel('fmv.frameFwdAria', t)}" title="Step forward 1 frame (.)"${lockAttrs}>+1f</button>
                  <button type="button" class="fmv-hud-btn fmv-hud-hide-sm" id="btn-mute-toggle" aria-pressed="${isMuted}" aria-label="${resolveFmvLabel(isMuted ? 'fmv.unmuteAria' : 'fmv.muteAria', t)}" title="${isMuted ? 'Unmute (M)' : 'Mute (M)'}"${lockAttrs}>${isMuted ? MISSION_ICONS['volumeOff'] : MISSION_ICONS['volumeOn']}</button>
                </div>
                <div class="fmv-hud-group">
                  <button type="button" class="fmv-hud-btn fmv-hud-hide-sm" id="btn-add-marker" aria-label="${resolveFmvLabel('fmv.tagMarkerAria', t)}" title="Bookmark anomaly frame (B)"${lockAttrs}>${MISSION_ICONS['flag']}<span>Tag</span></button>
                  <button type="button" class="fmv-hud-btn fmv-hud-hide-sm" id="btn-export-markers" aria-label="${resolveFmvLabel('fmv.exportMarkersAria', t)}" title="Export debrief markers JSON">${MISSION_ICONS['download']}<span>Export</span></button>
                  <select id="fmv-rate" class="fmv-hud-select" aria-label="${resolveFmvLabel('fmv.rateSelectAria', t)}"${lockAttrs}>
                    <option value="0.25">0.25x</option>
                    <option value="0.5">0.5x</option>
                    <option value="1" selected>1.0x</option>
                    <option value="2">2.0x</option>
                  </select>
                  <button type="button" class="fmv-hud-btn" id="btn-fs" aria-pressed="false" aria-label="${resolveFmvLabel('fmv.fullscreenAria', t)}" title="Fullscreen (F)">${MISSION_ICONS['fullscreen']}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="fmv-debrief-strip" aria-label="${resolveFmvLabel('fmv.debriefStripAria', t)}">
            <p class="fmv-debrief-hint">Drop any local .mp4/.webm/.mov/.mkv onto the player above (100% offline, zero upload).</p>
          </div>
        </div>
        <div class="telem-card" aria-label="${resolveFmvLabel('fmv.telemetryCardAria', t)}">
          <div style="color:#d4a843;letter-spacing:0.08em;font-size:0.72rem;">LIVE SYNCHRONIZED TELEMETRY</div>
          <div class="telem-row"><span>SOURCE</span><span id="t-source">${esc(vm.activeClipLabel)}</span></div>
          <div class="telem-row"><span>ALTITUDE</span><span id="t-alt">${initialTelemetry.altitudeFt.toLocaleString()} ft</span></div>
          <div class="telem-row"><span>AIRSPEED</span><span id="t-spd">${initialTelemetry.airspeedKts} kts</span></div>
          <div class="telem-row"><span>PITCH / ROLL</span><span id="t-att">${initialTelemetry.pitchDeg}° / ${initialTelemetry.rollDeg}°</span></div>
          <div class="telem-row"><span>FRAME INDEX</span><span id="t-frame">#${initialTelemetry.frameNum} (${FMV_FPS}fps)</span></div>
          <div class="telem-row"><span>TRANSPORT</span><span>${isLocal ? 'Cinema HUD + &lt;video&gt; (0 iframes)' : 'Cinema HUD + 24fps EO/IR'}</span></div>
          <div style="color:#94a3b8;letter-spacing:0.08em;font-size:0.72rem;margin-top:0.3rem;">ANOMALY / DEBRIEF MARKERS</div>
          <div id="marker-list" class="marker-list" aria-live="polite">
            ${vm.markers.length === 0 ? '<span style="color:#64748b;">Click "Tag Anomaly" or press B during playback to bookmark frames for debrief export.</span>' : ''}
          </div>
        </div>
      </div>
    </section>
  `;
};
