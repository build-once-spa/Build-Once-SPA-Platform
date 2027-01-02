import { actionStatusView, renderActionStatus, type ActionRunStamp } from '#shared';
import { BIO_ICONS } from '#bio/components/bioInteractions';
import { MUTATION_PRESETS, transcribeToMrna, translateMrna } from '#bio/features/codec/index';
import type { BioNetworkProof, Dna2BitBenchmarkResult, PointMutationReport } from '#bio/shared/types';
import { escapeBioHtml } from '#bio/features/imaging/index';
import { BIO_LAB_LABEL_KEY, resolveBioLabLabel } from './bioCopy.ts';

/** Renders Section 2: Interactive 3D B-DNA Double Helix + Point-Mutation Lab. */
export const renderHelixAndMutationSection = (
  mutation: PointMutationReport,
  activePresetId: string,
  helixBackend: 'webgl' | 'canvas-2d',
): string => {
  const codons = translateMrna(transcribeToMrna(mutation.mutatedDna));
  const badgeLabel =
    mutation.kind === 'none'
      ? 'Wild-Type (No Mutation)'
      : `${mutation.kind.toUpperCase()} MUTATION`;

  return `
    <section class="panel" id="dna-helix-lab" aria-label="${resolveBioLabLabel(BIO_LAB_LABEL_KEY.HELIX_LAB_ARIA)}">
      <div class="subhead-row">
        <h2>${resolveBioLabLabel(BIO_LAB_LABEL_KEY.HELIX_LAB_HEADING)}</h2>
        <span class="http-pill" id="helix-backend-pill">${helixBackend === 'webgl' ? 'WebGL 3D Helix' : 'Canvas 2D 3D-Projection'} · Drag to Orbit</span>
      </div>
      <p class="problem-note"><strong>Plain-English Intuition:</strong> Cells read DNA in 3-letter words called <strong>codons</strong> (64 combinations mapping to 20 amino acids + STOP). Click any <strong>Mutate 1 DNA Letter</strong> button to see how changing a single letter can be harmless (<strong>Silent</strong>), swap an amino acid (<strong>Missense</strong>), or cut a protein short (<strong>Nonsense</strong>).</p>
      <div class="bio-split-grid">
        <div class="bio-card">
          <div class="canvas-frame">
            <canvas id="canvas-dna-helix" class="helix-canvas" aria-label="${resolveBioLabLabel(BIO_LAB_LABEL_KEY.HELIX_CANVAS_ARIA)}"></canvas>
          </div>
          <div class="legend-row">
            <span><span class="legend-dot" style="background:#38bdf8"></span>A–T Pair</span>
            <span><span class="legend-dot" style="background:#10b981"></span>C–G Pair</span>
            <span><span class="legend-dot" style="background:#facc15"></span>Active Mutated Codon (#${mutation.codonIndex + 1})</span>
          </div>
        </div>
        <div class="bio-card">
          <div class="control-group-label">${BIO_ICONS['dna']}<span>Mutate 1 DNA Letter</span></div>
          <div class="btn-row" role="tablist" aria-label="${resolveBioLabLabel(BIO_LAB_LABEL_KEY.MUTATION_PRESETS_ARIA)}">
            ${MUTATION_PRESETS.map((preset) => {
              const on = activePresetId === preset.id;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="btn mutation-btn${on ? ' active' : ''}" data-mutation-preset="${preset.id}">${escapeBioHtml(preset.label)}</button>`;
            }).join('')}
          </div>
          <div id="mutation-verdict" class="mutation-banner ${mutation.kind}" role="status" aria-live="polite">
            <strong>${badgeLabel}:</strong> ${escapeBioHtml(mutation.explanation)}
          </div>
          <div class="codon-strip" aria-label="${resolveBioLabLabel(BIO_LAB_LABEL_KEY.CODON_STRIP_ARIA)}">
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
};

/** Renders the in-place update cards for the 100K-base DNA benchmark metrics. */
export const renderDnaBenchmarkMetricCards = (bench: Dna2BitBenchmarkResult): string => {
  return `
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Exact Memory Reduction</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${(bench.asciiBytes / 1000).toFixed(0)} KB → ${(bench.packedBytes / 1000).toFixed(0)} KB (${bench.compressionRatio.toFixed(2)}×)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Naive ASCII Scan (${bench.motif})</span><span class="readout-tag">READOUT</span></span><span class="kv-val">${bench.asciiMs.toFixed(2)} ms (${bench.asciiMatches} hits)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>2-Bit Packed Bitwise Scan</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${bench.packedMs.toFixed(2)} ms (${bench.speedupFactor.toFixed(2)}×)</span></div>
        <div class="kv-box metric-card readout"><span class="kv-label"><span>Roundtrip &amp; Match Parity</span><span class="readout-tag">READOUT</span></span><span class="kv-val bio-good">${bench.roundtripExact && bench.matchesExact ? 'EXACT 100%' : 'MISMATCH'} · CRC ${bench.crc32Hex}</span></div>`;
};

/** Renders Section 3: 100,000-Base Speed & Memory Race + Live Build-Once Subpath Proof. */
export const renderBenchmarkAndProofSection = (
  bench: Dna2BitBenchmarkResult,
  proof: BioNetworkProof,
  browserPathname: string,
  versionSha: string,
  benchmarkRunStamp?: ActionRunStamp | null,
): string => {
  const rerun = Boolean(benchmarkRunStamp);
  const benchmarkStatus = actionStatusView(benchmarkRunStamp);

  return `
    <section class="panel" id="dna-benchmark" aria-label="${resolveBioLabLabel(BIO_LAB_LABEL_KEY.BENCHMARK_ARIA)}">
      <div class="subhead-row">
        <h2>${resolveBioLabLabel(BIO_LAB_LABEL_KEY.BENCHMARK_HEADING)}</h2>
        <button type="button" class="btn primary race-btn" id="btn-run-dna-race">${BIO_ICONS['play']}<span data-action-label>${rerun ? 'Re-Run 100,000-Base Speed &amp; Memory Race' : 'Run 100,000-Base Speed &amp; Memory Race'}</span></button>
      </div>
      ${renderActionStatus('dna-benchmark-status', benchmarkStatus)}
      <p class="problem-note"><strong>Why 2-Bit Packing Works:</strong> DNA only has 4 letters (<code>A, C, G, T</code>). Plain text wastes 8 bits per letter, whereas 2 bits (<code>00, 01, 10, 11</code>) pack <strong>4 letters into every single byte</strong>—shrinking 100,000 bases from <strong>100 KB → 25 KB</strong> losslessly with exact CRC-32 verification.</p>
      <div class="kv-grid" id="dna-benchmark-metrics" aria-live="polite">${renderDnaBenchmarkMetricCards(bench)}
      </div>
      <div class="diff-grid">
        <div class="diff-card diff-fail">
          <span class="diff-title">${BIO_ICONS['xCircle']}<span>Standard Hardcoded SPA</span></span>
          <div class="diff-code" id="bio-proof-broken">fetch("${escapeBioHtml(proof.brokenUrl)}") → ${escapeBioHtml(proof.brokenHttpStatus)}</div>
          <div>Root-relative <code>/assets/</code> paths break when mounted at <code>/bio/</code> without a dedicated CI rebuild.</div>
        </div>
        <div class="diff-card diff-pass">
          <span class="diff-title">${BIO_ICONS['check']}<span>Build-Once-SPA Runtime (/bio/)</span></span>
          <div class="diff-code" id="bio-proof-live">fetch(resolvedBundle) → ${escapeBioHtml(proof.liveHttpStatus)} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapeBioHtml(proof.liveSha256)}</div>
          <div>Live path: <code>${escapeBioHtml(browserPathname)}</code> · Stamped release: <code id="bio-version-sha">${escapeBioHtml(versionSha)}</code>.</div>
        </div>
      </div>
    </section>`;
};
