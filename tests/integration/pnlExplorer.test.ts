import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_TICK_COUNT,
  SYNTHETIC_DESK_CATALOG,
  aggregateColumnarStore,
  aggregateNaiveRows,
  buildFilteredSortedIndices,
  buildHierarchyPivot,
  formatTradingMinute,
  generatePnlDatasets,
  renderPnlExplorerHtml,
  runLivePnlBenchmark,
} from '@build-once-spa/example-pnl-explorer';
import { createInitialDogfoodState, resolveDisplayLayout } from '@build-once-spa/example-shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

describe('Global Financial PnL & Forecast Time-Series Explorer', () => {
  it('should generate 50,000 deterministic synthetic ticks and prove < 1e-6 naive vs. columnar numerical equivalence [SPEC-BIZ-003]', () => {
    const first = generatePnlDatasets(DEFAULT_TICK_COUNT);
    const second = generatePnlDatasets(DEFAULT_TICK_COUNT);

    assert.equal(first.rows.length, 50_000);
    assert.equal(first.columnar.length, 50_000);
    assert.equal(SYNTHETIC_DESK_CATALOG.length, 12);
    assert.equal(first.rows[0]?.tickId, second.rows[0]?.tickId);
    assert.equal(first.rows[49_999]?.pnlUsd, second.rows[49_999]?.pnlUsd);
    assert.ok(first.columnar.byteLength > 1_000_000 && first.columnar.byteLength < 2_000_000);

    const naiveAll = aggregateNaiveRows(first.rows);
    const colAll = aggregateColumnarStore(first.columnar);

    assert.equal(naiveAll.matchedRows, 50_000);
    assert.equal(colAll.matchedRows, 50_000);
    assert.ok(Math.abs(naiveAll.totalPnlUsd - colAll.totalPnlUsd) < 1e-6, 'Total PnL must match within 1e-6 USD');
    assert.ok(Math.abs(naiveAll.totalNotionalM - colAll.totalNotionalM) < 1e-6, 'Notional must match within 1e-6');
    for (let r = 0; r < 3; r += 1) {
      assert.ok(Math.abs(naiveAll.regionPnlUsd[r]! - colAll.regionPnlUsd[r]!) < 1e-6, `Region ${r} PnL must match`);
    }
    assert.equal(naiveAll.intradaySeries.length, 24);
    assert.equal(colAll.intradaySeries.length, 24);
    assert.ok(
      Math.abs(naiveAll.intradaySeries[23]!.totalCumUsd - colAll.intradaySeries[23]!.totalCumUsd) < 1e-6,
      'Final intraday cumulative PnL bucket must match within 1e-6 USD',
    );

    const filter = { region: 'EMEA' as const, assetClass: 'FX' as const, searchQuery: 'LDN' };
    const naiveFiltered = aggregateNaiveRows(first.rows, filter);
    const colFiltered = aggregateColumnarStore(first.columnar, filter);
    assert.equal(naiveFiltered.matchedRows, colFiltered.matchedRows);
    assert.ok(colFiltered.matchedRows > 1_000, 'EMEA FX desk filter should return thousands of ticks');
    assert.ok(Math.abs(naiveFiltered.totalPnlUsd - colFiltered.totalPnlUsd) < 1e-6);

    const binTotal = colAll.calibrationBins.reduce((acc, b) => acc + b.count, 0);
    assert.equal(colAll.calibrationBins.length, 10);
    assert.equal(binTotal, 50_000, 'All 10 calibration decile bins must account for every tick');
    assert.ok(colAll.brierScore > 0.05 && colAll.brierScore < 0.35, `Expected realistic Brier score, got ${colAll.brierScore}`);
    assert.ok(colAll.logLoss > 0.1 && colAll.logLoss < 1.0, `Expected realistic log-loss, got ${colAll.logLoss}`);
    assert.ok(colAll.expectedCalibrationError >= 0 && colAll.expectedCalibrationError < 0.1, 'Synthetic calibrated model ECE must stay tight');
    assert.equal(formatTradingMinute(0), '08:00');
    assert.equal(formatTradingMinute(480), '16:00');
    assert.equal(colAll.intradaySeries[0]?.timeLabel, '08:20');
    assert.equal(colAll.intradaySeries[colAll.intradaySeries.length - 1]?.timeLabel, '16:00');
    assert.equal(colAll.calibrationBins[0]?.rangeLabel, '0–10%');
    assert.equal(colAll.calibrationBins[colAll.calibrationBins.length - 1]?.rangeLabel, '90–100%');
  });

  it('should execute real measured naive vs. columnar benchmark with columnar speedup and valid pivot/sorting', () => {
    const dataset = generatePnlDatasets(DEFAULT_TICK_COUNT);
    const bench = runLivePnlBenchmark(dataset.rows, dataset.columnar, 6);

    assert.equal(bench.rowCount, 50_000);
    assert.equal(bench.equivalent, true);
    assert.ok(bench.maxDeltaUsd < 1e-6);
    assert.ok(bench.naiveMs > 0 && bench.columnarMs > 0);
    assert.ok(bench.naiveRowsPerSec > 0 && bench.columnarRowsPerSec > 0);
    assert.ok(bench.columnarBytes < bench.naiveEstimatedBytes, 'Columnar TypedArrays must use far less RAM than JS row objects');
    assert.ok(bench.speedupRatio > 1.0, `Expected columnar TypedArray speedup > 1.0x, measured ${bench.speedupRatio.toFixed(2)}x`);

    const pivot = buildHierarchyPivot(dataset.columnar);
    assert.equal(pivot.length, 12);
    assert.equal(pivot.reduce((acc, d) => acc + d.count, 0), 50_000);

    const sortedDesc = buildFilteredSortedIndices(dataset.columnar, {
      region: 'Americas',
      assetClass: 'ALL',
      desk: 'ALL',
      searchQuery: '',
      sortKey: 'pnlUsd',
      sortDir: 'desc',
    });
    assert.ok(sortedDesc.length > 10_000);
    assert.ok(dataset.columnar.pnlUsd[sortedDesc[0]!]! >= dataset.columnar.pnlUsd[sortedDesc[1]!]!);

    const html = renderPnlExplorerHtml({
      totalRows: dataset.columnar.length,
      filter: {
        region: 'ALL',
        assetClass: 'ALL',
        desk: 'ALL',
        searchQuery: '',
        sortKey: 'tickId',
        sortDir: 'asc',
      },
      chartMode: 'split',
      aggregation: aggregateColumnarStore(dataset.columnar),
      deskPivot: pivot,
      benchmark: bench,
      networkProof: {
        brokenUrl: '/assets/pnl-explorer.js',
        brokenHttpStatus: '404 Not Found',
        liveUrl: '/Build-Once-SPA-Platform/finance/assets/pnl-explorer.js',
        liveHttpStatus: '200 OK',
        liveBytes: 24500,
        liveSha256: '0123456789abcdef',
      },
      browserPathname: '/Build-Once-SPA-Platform/finance/',
      versionSha: 'abc12345',
      activeRole: 'cto',
      layout: resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 }),
      dogfood: createInitialDogfoodState(),
    });

    assert.ok(html.includes('Global Financial PnL &amp; Forecast Time-Series Explorer'));
    assert.ok(html.includes('id="canvas-intraday-pnl"') && html.includes('id="canvas-calibration"'));
    assert.ok(html.includes('id="layout-dogfood-drawer"') && html.includes('id="role-perspectives"'));
    assert.ok(html.includes('0123456789abcdef'));
    assert.ok(html.includes('Filtered Total PnL'));
    assert.ok(html.includes('X: 24 × 20-minute buckets (08:00→16:00) · Y: cumulative PnL (USD)'));
    assert.ok(html.includes('X: mean predicted probability (0–100%) · Y: realized frequency (0–100%) · 10% bins (0–10% … 90–100%)'));
  });

  it('should emit content-hashed pnl-explorer.<hash>.js, runtime bootstrap, and version.json in dist', async () => {
    const isolatedDist = await fs.mkdtemp(path.join(os.tmpdir(), 'pnl-explorer-dist-'));
    try {
      execFileSync(
        'npm',
        [
          'run',
          'build',
          '-w',
          '@build-once-spa/example-pnl-explorer',
          '--',
          '--outDir',
          isolatedDist,
          '--bypass-lock',
        ],
        {
          cwd: REPO_ROOT,
          stdio: 'pipe',
        },
      );
      const html = await fs.readFile(path.join(isolatedDist, 'index.html'), 'utf8');
      const hashed = /assets\/pnl-explorer\.([A-Za-z0-9_-]{8})\.js/.exec(html);
      assert.ok(hashed?.[0], 'Expected content-hashed assets/pnl-explorer.<hash>.js');
      assert.ok(html.includes('__BUILD_ONCE_RESOLVE_ASSET__'));
      await fs.access(path.join(isolatedDist, hashed[0]));

      const manifest = JSON.parse(await fs.readFile(path.join(isolatedDist, 'version.json'), 'utf8'));
      assert.equal(manifest.appName, 'build-once-spa-pnl-explorer');
    } finally {
      await fs.rm(isolatedDist, { recursive: true, force: true });
    }
  });
});
