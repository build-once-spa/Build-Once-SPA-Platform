import { BIO_ICONS } from '#bio/components/bioInteractions';
import {
  SLICE_DEPTH_RANGE,
  WINDOW_LEVEL_RANGE,
  WINDOW_WIDTH_RANGE,
  formatRawIntensity,
} from '#bio/shared/data/bioSliderSpecs';
import type { ColormapLut, SliceViewerSettings } from '#bio/shared/types';

/** Escapes dynamic text safely before inserting into HTML templates. */
export function escapeBioHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const LUT_OPTIONS: ReadonlyArray<{ readonly id: ColormapLut; readonly label: string }> = Object.freeze([
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'viridis', label: 'Viridis' },
  { id: 'thermal', label: 'Thermal' },
  { id: 'sobel', label: 'Sobel Edge' },
]);

/** Renders Section 1: Pure WebGL GLSL 16-bit Shepp-Logan Medical Slice Viewer. */
export function renderSliceViewerSection(
  settings: SliceViewerSettings,
  rendererBackend: 'webgl' | 'canvas-2d',
): string {
  return `
    <section class="panel" id="medical-slice" aria-label="WebGL 16-Bit Medical Imaging Slice Viewer">
      <div class="subhead-row">
        <h2>1. WebGL GPU-Shader 16-Bit Medical Slice Viewer (Shepp-Logan Phantom)</h2>
        <span class="http-pill" id="slice-backend-pill">Renderer: ${rendererBackend === 'webgl' ? 'WebGL GLSL 16-Bit' : 'Canvas 2D Fallback'} · 256×256 Uint16</span>
      </div>
      <p class="problem-note"><strong>Plain-English Intuition:</strong> Hospital CT/MRI scanners store 65,536 brightness levels per pixel (16-bit), far more than a screen can show at once. Drag <strong>Window Width / Level (WW/WL)</strong> below to spotlight soft tissue vs. bone, or switch colormaps to run a live <strong>3×3 Sobel edge detector</strong> in the GPU fragment shader. Slider scales are explicit: Window Width <code>${formatRawIntensity(WINDOW_WIDTH_RANGE.min)}–${formatRawIntensity(WINDOW_WIDTH_RANGE.max)}</code> raw 16-bit units, Window Level (center brightness) <code>${formatRawIntensity(WINDOW_LEVEL_RANGE.min)}–${formatRawIntensity(WINDOW_LEVEL_RANGE.max)}</code> raw 16-bit units, and Slice Depth <code>${SLICE_DEPTH_RANGE.min.toFixed(2)}–${SLICE_DEPTH_RANGE.max.toFixed(2)}</code> normalized (<code>0 = bottom</code>, <code>1 = top</code>).</p>
      <div class="bio-split-grid">
        <div class="bio-card">
          <div class="canvas-frame">
            <canvas id="canvas-medical-slice" class="bio-canvas" aria-label="16-bit Shepp-Logan CT/MRI phantom slice"></canvas>
          </div>
          <div class="control-group-label">${BIO_ICONS['sliders']}<span>GPU Shader Colormap</span></div>
          <div class="btn-row" role="tablist" aria-label="Medical Colormap Lookup Table">
            ${LUT_OPTIONS.map((opt) => {
              const on = settings.lut === opt.id;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="btn colormap-btn${on ? ' active' : ''}" data-lut-mode="${opt.id}">${opt.label}</button>`;
            }).join('')}
          </div>
        </div>
        <div class="bio-card">
          <div class="slider-grid">
            <div class="slider-box">
              <label for="slider-ww"><span>Window Width (Contrast)</span><strong id="val-ww">${settings.windowWidth}</strong></label>
              <input id="slider-ww" type="range" min="${WINDOW_WIDTH_RANGE.min}" max="${WINDOW_WIDTH_RANGE.max}" step="${WINDOW_WIDTH_RANGE.step}" value="${settings.windowWidth}" aria-valuetext="${settings.windowWidth} raw 16-bit intensity units (range ${WINDOW_WIDTH_RANGE.min} to ${WINDOW_WIDTH_RANGE.max})" />
              <div class="slider-scale" aria-hidden="true"><span>${formatRawIntensity(WINDOW_WIDTH_RANGE.min)}</span><span>raw 16-bit units</span><span>${formatRawIntensity(WINDOW_WIDTH_RANGE.max)}</span></div>
            </div>
            <div class="slider-box">
              <label for="slider-wl"><span>Window Level (Center Brightness)</span><strong id="val-wl">${settings.windowLevel}</strong></label>
              <input id="slider-wl" type="range" min="${WINDOW_LEVEL_RANGE.min}" max="${WINDOW_LEVEL_RANGE.max}" step="${WINDOW_LEVEL_RANGE.step}" value="${settings.windowLevel}" aria-valuetext="${settings.windowLevel} raw 16-bit intensity units (range ${WINDOW_LEVEL_RANGE.min} to ${WINDOW_LEVEL_RANGE.max})" />
              <div class="slider-scale" aria-hidden="true"><span>${formatRawIntensity(WINDOW_LEVEL_RANGE.min)}</span><span>raw 16-bit units</span><span>${formatRawIntensity(WINDOW_LEVEL_RANGE.max)}</span></div>
            </div>
            <div class="slider-box">
              <label for="slider-z"><span>Slice Depth (Z-Axis)</span><strong id="val-z">${settings.sliceZ.toFixed(2)}</strong></label>
              <input id="slider-z" type="range" min="${SLICE_DEPTH_RANGE.min}" max="${SLICE_DEPTH_RANGE.max}" step="${SLICE_DEPTH_RANGE.step}" value="${settings.sliceZ.toFixed(2)}" aria-valuetext="Slice depth ${settings.sliceZ.toFixed(2)} of 1.00 normalized (0 = bottom, 1 = top)" />
              <div class="slider-scale" aria-hidden="true"><span>${SLICE_DEPTH_RANGE.min.toFixed(2)} (bottom)</span><span>normalized Z</span><span>${SLICE_DEPTH_RANGE.max.toFixed(2)} (top)</span></div>
            </div>
          </div>
          <div class="kv-grid">
            <div class="kv-box metric-card readout"><span class="kv-label"><span>Raw Buffer</span><span class="readout-tag">READOUT</span></span><span class="kv-val">Uint16Array (128 KB)</span></div>
            <div class="kv-box metric-card readout"><span class="kv-label"><span>GLSL Packing</span><span class="readout-tag">READOUT</span></span><span class="kv-val">Hi/Lo 16-Bit RG Texture</span></div>
            <div class="kv-box metric-card readout"><span class="kv-label"><span>Active Colormap</span><span class="readout-tag">READOUT</span></span><span class="kv-val">${escapeBioHtml(settings.lut)}</span></div>
          </div>
        </div>
      </div>
    </section>`;
}
