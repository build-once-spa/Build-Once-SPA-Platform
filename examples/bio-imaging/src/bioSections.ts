import { BIO_ICONS } from './bioInteractions.ts';
import {
  SLICE_DEPTH_RANGE,
  WINDOW_LEVEL_RANGE,
  WINDOW_WIDTH_RANGE,
  formatRawIntensity,
} from './bioSliderSpecs.ts';
import type {
  BioNetworkProof,
  ColormapLut,
  Dna2BitBenchmarkResult,
  PointMutationReport,
  SliceViewerSettings,
} from './bioTypes.ts';
import { MUTATION_PRESETS, transcribeToMrna, translateMrna } from './dnaCodec.ts';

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

/** Renders Section 2: Interactive 3D B-DNA Double Helix + Point-Mutation Lab. */
export function renderHelixAndMutationSection(
  mutation: PointMutationReport,
  activePresetId: string,
  helixBackend: 'webgl' | 'canvas-2d',
): string {
  const codons = translateMrna(transcribeToMrna(mutation.mutatedDna));
  const badgeLabel =
    mutation.kind === 'none'
      ? 'Wild-Type (No Mutation)'
      : `${mutation.kind.toUpperCase()} MUTATION`;

  return `
    <section class="panel" id="dna-helix-lab" aria-label="3D B-DNA Double Helix and Point-Mutation Lab">
      <div class="subhead-row">
        <h2>2. Interactive 3D B-DNA Double Helix &amp; Point-Mutation Lab (64-Codon Code)</h2>
        <span class="http-pill" id="helix-backend-pill">${helixBackend === 'webgl' ? 'WebGL 3D Helix' : 'Canvas 2D 3D-Projection'} · Drag to Orbit</span>
      </div>
      <p class="problem-note"><strong>Plain-English Intuition:</strong> Cells read DNA in 3-letter words called <strong>codons</strong> (64 combinations mapping to 20 amino acids + STOP). Click any <strong>Mutate 1 DNA Letter</strong> button to see how changing a single letter can be harmless (<strong>Silent</strong>), swap an amino acid (<strong>Missense</strong>), or cut a protein short (<strong>Nonsense</strong>).</p>
      <div class="bio-split-grid">
        <div class="bio-card">
          <div class="canvas-frame">
            <canvas id="canvas-dna-helix" class="helix-canvas" aria-label="Interactive 3D B-DNA Double Helix"></canvas>
          </div>
          <div class="legend-row">
            <span><span class="legend-dot" style="background:#38bdf8"></span>A–T Pair</span>
            <span><span class="legend-dot" style="background:#10b981"></span>C–G Pair</span>
            <span><span class="legend-dot" style="background:#facc15"></span>Active Mutated Codon (#${mutation.codonIndex + 1})</span>
          </div>
        </div>
        <div class="bio-card">
          <div class="control-group-label">${BIO_ICONS['dna']}<span>Mutate 1 DNA Letter</span></div>
          <div class="btn-row" role="tablist" aria-label="Mutate 1 DNA Letter Presets">
            ${MUTATION_PRESETS.map((preset) => {
              const on = activePresetId === preset.id;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="btn mutation-btn${on ? ' active' : ''}" data-mutation-preset="${preset.id}">${escapeBioHtml(preset.label)}</button>`;
            }).join('')}
          </div>
          <div id="mutation-verdict" class="mutation-banner ${mutation.kind}" role="status" aria-live="polite">
            <strong>${badgeLabel}:</strong> ${escapeBioHtml(mutation.explanation)}
          </div>
          <div class="codon-strip" aria-label="Translated Amino Acid Chain">
            ${codons.map((c) => {
              const cls = c.index === mutation.codonIndex ? (c.isStop ? 'stop' : 'mutated') : c.isStop ? 'stop' : '';
              return `
                <div class="codon-chip ${cls}">
                  <span class="codon-dna">${c.dnaCodon}</span>
                  <span class="codon-aa">${c.aminoCode}</span>
                </div>`;
            }).join('')}
          </div>
          <div class="kv-grid">
            <div class="kv-box metric-card readout"><span class="kv-label"><span>24-Base ASCII Size</span><span class="readout-tag">READOUT</span></span><span class="kv-val">${mutation.mutatedDna.length} bytes</span></div>
            <div class="kv-box metric-card readout"><span class="kv-label"><span>2-Bit Packed Size</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${mutation.packedBytes.byteLength} bytes (4.00×)</span></div>
            <div class="kv-box metric-card readout"><span class="kv-label"><span>IEEE CRC-32 Checksum</span><span class="readout-tag">READOUT</span></span><span class="kv-val">0x${mutation.crc32Hex}</span></div>
          </div>
        </div>
      </div>
    </section>`;
}

/** Renders Section 3: 100,000-Base Speed & Memory Race + Live Build-Once Subpath Proof. */
export function renderBenchmarkAndProofSection(
  bench: Dna2BitBenchmarkResult,
  proof: BioNetworkProof,
  browserPathname: string,
  versionSha: string,
): string {
  return `
    <section class="panel" id="dna-benchmark" aria-label="100,000-Base 2-Bit Genetic Codec Speed and Memory Race">
      <div class="subhead-row">
        <h2>3. Live 100,000-Base Speed &amp; Memory Race + Build-Once Subpath Proof</h2>
        <button type="button" class="btn primary race-btn" id="btn-run-dna-race">${BIO_ICONS['play']}<span>Run 100,000-Base Speed &amp; Memory Race</span></button>
      </div>
      <p class="problem-note"><strong>Why 2-Bit Packing Works:</strong> DNA only has 4 letters (<code>A, C, G, T</code>). Plain text wastes 8 bits per letter, whereas 2 bits (<code>00, 01, 10, 11</code>) pack <strong>4 letters into every single byte</strong>—shrinking 100,000 bases from <strong>100 KB → 25 KB</strong> losslessly with exact CRC-32 verification.</p>
      <div class="kv-grid" id="dna-benchmark-metrics" aria-live="polite">
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Exact Memory Reduction</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${(bench.asciiBytes / 1000).toFixed(0)} KB → ${(bench.packedBytes / 1000).toFixed(0)} KB (${bench.compressionRatio.toFixed(2)}×)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Naive ASCII Scan (${bench.motif})</span><span class="readout-tag">READOUT</span></span><span class="kv-val">${bench.asciiMs.toFixed(2)} ms (${bench.asciiMatches} hits)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>2-Bit Packed Bitwise Scan</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${bench.packedMs.toFixed(2)} ms (${bench.speedupFactor.toFixed(2)}×)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Roundtrip &amp; Match Parity</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${bench.roundtripExact && bench.matchesExact ? 'EXACT 100%' : 'MISMATCH'} · CRC ${bench.crc32Hex}</span></div>
      </div>
      <div class="diff-grid">
        <div class="diff-card diff-fail">
          <span class="diff-title">${BIO_ICONS['xCircle']}<span>Standard Hardcoded SPA</span></span>
          <div class="diff-code">fetch("${escapeBioHtml(proof.brokenUrl)}") → ${escapeBioHtml(proof.brokenHttpStatus)}</div>
          <div>Root-relative <code>/assets/</code> paths break when mounted at <code>/bio/</code> without a dedicated CI rebuild.</div>
        </div>
        <div class="diff-card diff-pass">
          <span class="diff-title">${BIO_ICONS['check']}<span>Build-Once-SPA Runtime (/bio/)</span></span>
          <div class="diff-code">fetch(resolvedBundle) → ${escapeBioHtml(proof.liveHttpStatus)} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapeBioHtml(proof.liveSha256)}</div>
          <div>Live path: <code>${escapeBioHtml(browserPathname)}</code> · Stamped release: <code>${escapeBioHtml(versionSha)}</code>.</div>
        </div>
      </div>
    </section>`;
}
