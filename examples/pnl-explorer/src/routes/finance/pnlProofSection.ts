import { actionStatusView, renderActionStatus, type ActionRunStamp } from '#shared';
import { PNL_ICONS } from '#pnl/components/pnlInteractions';
import type { PnlNetworkProof } from '#pnl/shared/api/pnlNetworkProof';
import { escapePnlHtml } from './pnlSections.ts';
import { PNL_EXPLORER_LABEL_KEY, resolvePnlExplorerLabel } from './pnlCopy.ts';
import type { BenchmarkComparison } from '#pnl/shared/types';

/** Renders the in-place benchmark comparison cards for naive vs. columnar timings. */
export const renderPnlBenchmarkMetrics = (benchmark: BenchmarkComparison): string => {
  const colMb = (benchmark.columnarBytes / (1024 * 1024)).toFixed(2);
  const naiveMb = (benchmark.naiveEstimatedBytes / (1024 * 1024)).toFixed(2);

  return `
        <div class="diff-card diff-fail">
          <span class="diff-title">${PNL_ICONS['xCircle']}<span>Naive JS Object-Row Loop</span></span>
          <div class="diff-code">${benchmark.naiveMs.toFixed(2)} ms / pass · ${benchmark.naiveRowsPerSec.toLocaleString()} rows/sec</div>
          <div>Scattered JS object heap footprint: ~${naiveMb} MB (${benchmark.rowCount.toLocaleString()} × 144B object floor) + string lookups per row.</div>
        </div>
        <div class="diff-card diff-pass">
          <span class="diff-title">${PNL_ICONS['check']}<span>Columnar TypedArray Scan (kdb+/pandas SoA)</span></span>
          <div class="diff-code">${benchmark.columnarMs.toFixed(2)} ms / pass · ${benchmark.columnarRowsPerSec.toLocaleString()} rows/sec · ${benchmark.speedupRatio.toFixed(2)}× measured</div>
          <div>Exact TypedArray footprint: <strong>${colMb} MB</strong> (${benchmark.columnarBytes.toLocaleString()} bytes) · Equivalence: <strong>${benchmark.equivalent ? 'PASS (< 1e-6 USD)' : 'MISMATCH'}</strong>.</div>
        </div>`;
};

/** Renders the Live Measured Naive Row-Loop vs. Columnar Typed-Array Benchmark and Live SHA-256 Subpath Proof. */
export const renderBenchmarkAndProofSection = (
  benchmark: BenchmarkComparison,
  proof: PnlNetworkProof,
  browserPathname: string,
  versionSha: string,
  benchmarkRunStamp?: ActionRunStamp | null,
): string => {
  const rerun = Boolean(benchmarkRunStamp);
  const benchmarkStatus = actionStatusView(benchmarkRunStamp);

  return `
    <section class="panel" id="columnar-benchmark" aria-label="${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.PROOF_SECTION_ARIA)}">
      <div class="subhead-row">
        <h2>${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.PROOF_SECTION_HEADING)}</h2>
        <button type="button" class="primary" id="btn-run-benchmark">${PNL_ICONS['zap']}<span data-action-label>${rerun ? 'Re-Run Live 50K Benchmark' : 'Run Live 50K Benchmark'}</span></button>
      </div>
      ${renderActionStatus('pnl-benchmark-status', benchmarkStatus)}
      <p class="problem-note"><strong>Zero fabricated numbers:</strong> Clicking above executes BOTH algorithms in your browser via <code>performance.now()</code> over ${benchmark.rowCount.toLocaleString()} deterministic ticks (${benchmark.iterations} timed passes) and asserts numerical equivalence (max delta <code>${benchmark.maxDeltaUsd.toExponential(2)} USD</code>).</p>
      <div class="diff-grid" id="pnl-benchmark-metrics">${renderPnlBenchmarkMetrics(benchmark)}
      </div>
      <div class="diff-grid">
        <div class="diff-card diff-fail">
          <span class="diff-title">${PNL_ICONS['xCircle']}<span>Hardcoded Root SPA Probe</span></span>
          <div class="diff-code" id="pnl-proof-broken">fetch("${escapePnlHtml(proof.brokenUrl)}") → ${escapePnlHtml(proof.brokenHttpStatus)}</div>
          <div>Hardcoded <code>/assets/</code> breaks when mounted under <code>/Build-Once-SPA-Platform/finance/</code>.</div>
        </div>
        <div class="diff-card diff-pass">
          <span class="diff-title">${PNL_ICONS['check']}<span>Build-Once Runtime Subpath Probe</span></span>
          <div class="diff-code" id="pnl-proof-live">fetch(resolvedBundle) → ${escapePnlHtml(proof.liveHttpStatus)} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${escapePnlHtml(proof.liveSha256)}</div>
          <div>Path: <code>${escapePnlHtml(browserPathname)}</code> · Stamped: <code id="pnl-version-sha">${escapePnlHtml(versionSha)}</code>.</div>
        </div>
      </div>
    </section>`;
};
