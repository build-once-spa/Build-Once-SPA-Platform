import type {
  BenchmarkComparison,
  CalibrationBin,
  ColumnarPnlStore,
  IntradayPnlBucket,
  PnlAggregationResult,
  PnlTickRow,
} from '#pnl/shared/types';
import { formatTradingMinute, TRADING_DAY_MINUTES } from './pnlDataset.ts';
import { DEFAULT_BENCHMARK_ITERATIONS } from './pnlDefaults.ts';

/** Intraday bucket count (20-minute intervals across 08:00..16:00). */
export const INTRADAY_BUCKETS = 24;

/** Decile bin count for the probabilistic forecast calibration reliability diagram. */
export const CALIBRATION_BINS = 10;

const ESTIMATED_JS_ROW_BYTES = 144;

/** Converts accumulated numeric arrays into the canonical PnlAggregationResult structure. */
export const finalizePnlAggregation = (
  matchedRows: number,
  totalPnlUsd: number,
  totalNotionalM: number,
  regionSums: Float64Array,
  bucketRegionPnl: Float64Array,
  binCounts: Int32Array,
  binPredSum: Float64Array,
  binRealSum: Float64Array,
  brierSum: number,
  logLossSum: number,
): PnlAggregationResult => {
  const intradaySeries: IntradayPnlBucket[] = [];
  let cumAmer = 0;
  let cumEmea = 0;
  let cumApac = 0;

  for (let b = 0; b < INTRADAY_BUCKETS; b += 1) {
    cumAmer += bucketRegionPnl[b * 3] ?? 0;
    cumEmea += bucketRegionPnl[b * 3 + 1] ?? 0;
    cumApac += bucketRegionPnl[b * 3 + 2] ?? 0;

    const min = Math.round(((b + 1) / INTRADAY_BUCKETS) * TRADING_DAY_MINUTES);
    intradaySeries.push({
      bucketIndex: b,
      timeLabel: formatTradingMinute(min),
      americasCumUsd: cumAmer,
      emeaCumUsd: cumEmea,
      apacCumUsd: cumApac,
      totalCumUsd: cumAmer + cumEmea + cumApac,
    });
  }

  const calibrationBins: CalibrationBin[] = [];
  let ece = 0;

  for (let k = 0; k < CALIBRATION_BINS; k += 1) {
    const count = binCounts[k] ?? 0;
    const meanPredicted = count > 0 ? (binPredSum[k] ?? 0) / count : (k + 0.5) / CALIBRATION_BINS;
    const realizedRate = count > 0 ? (binRealSum[k] ?? 0) / count : 0;
    if (matchedRows > 0 && count > 0) ece += (count / matchedRows) * Math.abs(realizedRate - meanPredicted);
    calibrationBins.push({
      binIndex: k,
      rangeLabel: `${k * 10}–${(k + 1) * 10}%`,
      count,
      meanPredicted,
      realizedRate,
    });
  }

  return {
    matchedRows,
    totalPnlUsd,
    totalNotionalM,
    regionPnlUsd: [regionSums[0] ?? 0, regionSums[1] ?? 0, regionSums[2] ?? 0],
    intradaySeries,
    calibrationBins,
    brierScore: matchedRows > 0 ? brierSum / matchedRows : 0,
    logLoss: matchedRows > 0 ? logLossSum / matchedRows : 0,
    expectedCalibrationError: ece,
  };
};

/** Runs real wall-clock timed iterations of naive row-loop vs. columnar TypedArray scans and verifies < 1e-6 parity. */
export const runMeasuredBenchmark = (
  rows: ReadonlyArray<PnlTickRow>,
  store: ColumnarPnlStore,
  runNaive: (r: ReadonlyArray<PnlTickRow>) => PnlAggregationResult,
  runColumnar: (s: ColumnarPnlStore) => PnlAggregationResult,
  iterations: number = DEFAULT_BENCHMARK_ITERATIONS,
): BenchmarkComparison => {
  const safeIters = Math.max(1, Math.floor(iterations));
  const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  const naiveWarm = runNaive(rows);
  const colWarm = runColumnar(store);

  const tNaive0 = now();
  let naiveResult = naiveWarm;
  for (let k = 0; k < safeIters; k += 1) naiveResult = runNaive(rows);
  const naiveTotalMs = Math.max(0.05, now() - tNaive0);

  const tCol0 = now();
  let colResult = colWarm;
  for (let k = 0; k < safeIters; k += 1) colResult = runColumnar(store);
  const colTotalMs = Math.max(0.05, now() - tCol0);

  const naiveMs = naiveTotalMs / safeIters;
  const columnarMs = colTotalMs / safeIters;
  const maxDeltaUsd = Math.max(
    Math.abs(naiveResult.totalPnlUsd - colResult.totalPnlUsd),
    Math.abs(naiveResult.regionPnlUsd[0] - colResult.regionPnlUsd[0]),
    Math.abs(naiveResult.regionPnlUsd[1] - colResult.regionPnlUsd[1]),
    Math.abs(naiveResult.regionPnlUsd[2] - colResult.regionPnlUsd[2]),
  );

  return {
    rowCount: store.length,
    iterations: safeIters,
    naiveMs,
    columnarMs,
    speedupRatio: naiveMs / columnarMs,
    naiveRowsPerSec: Math.round((store.length / naiveMs) * 1000),
    columnarRowsPerSec: Math.round((store.length / columnarMs) * 1000),
    columnarBytes: store.byteLength,
    naiveEstimatedBytes: store.length * ESTIMATED_JS_ROW_BYTES,
    maxDeltaUsd,
    equivalent: maxDeltaUsd < 1e-6 && naiveResult.matchedRows === colResult.matchedRows,
  };
};
