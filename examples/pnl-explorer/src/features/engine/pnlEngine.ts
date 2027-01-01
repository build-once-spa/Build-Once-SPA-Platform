import type {
  BenchmarkComparison,
  ColumnarPnlStore,
  PnlAggregationResult,
  PnlFilterState,
  PnlTickRow,
} from '#pnl/shared/types';
import { aggregateNaiveRows } from './naiveEngine.ts';
import { DEFAULT_BENCHMARK_ITERATIONS } from './pnlDefaults.ts';
import {
  CALIBRATION_BINS,
  INTRADAY_BUCKETS,
  finalizePnlAggregation,
  runMeasuredBenchmark,
} from './pnlBenchmark.ts';
import { ASSET_CLASS_LIST, REGION_LIST, TRADING_DAY_MINUTES } from './pnlDataset.ts';

const EPS = 1e-7;

/** Columnar TypedArray (kdb+/pandas-style) sequential scan with integer mask predicates and zero heap allocation. */
export const aggregateColumnarStore = (store: ColumnarPnlStore, filter?: Partial<PnlFilterState>): PnlAggregationResult => {
  const regCode = filter?.region && filter.region !== 'ALL' ? REGION_LIST.indexOf(filter.region) : -1;
  const assetCode = filter?.assetClass && filter.assetClass !== 'ALL' ? ASSET_CLASS_LIST.indexOf(filter.assetClass) : -1;
  const deskCode = filter?.desk && filter.desk !== 'ALL' ? store.desks.findIndex((d) => d.name === filter.desk) : -1;
  const query = (filter?.searchQuery ?? '').trim().toLowerCase();

  let deskMask = 0xffff;
  let numericQuery = false;
  if (query) {
    numericQuery = /^\d+$/.test(query);
    if (!numericQuery) {
      deskMask = 0;
      for (const d of store.desks) {
        if (`${d.region} ${d.assetClass} ${d.name}`.toLowerCase().includes(query)) deskMask |= 1 << d.code;
      }
    }
  }

  let matchedRows = 0;
  let totalPnlUsd = 0;
  let totalNotionalM = 0;
  let brierSum = 0;
  let logLossSum = 0;

  const regionSums = new Float64Array(3);
  const bucketRegionPnl = new Float64Array(INTRADAY_BUCKETS * 3);
  const binCounts = new Int32Array(CALIBRATION_BINS);
  const binPredSum = new Float64Array(CALIBRATION_BINS);
  const binRealSum = new Float64Array(CALIBRATION_BINS);

  const { length, regionCode: rArr, assetCode: aArr, deskCode: dArr, tickId: idArr, minuteSlot: mArr, notionalM: nArr, pnlUsd: pArr, forecastProb: fArr, realized: yArr } = store;

  for (let i = 0; i < length; i += 1) {
    const r = rArr[i] ?? 0;
    if (regCode >= 0 && r !== regCode) continue;
    if (assetCode >= 0 && (aArr[i] ?? 0) !== assetCode) continue;

    const d = dArr[i] ?? 0;
    if (deskCode >= 0 && d !== deskCode) continue;
    if (query) {
      if (numericQuery) {
        if (!String(idArr[i] ?? 0).includes(query)) continue;
      } else if ((deskMask & (1 << d)) === 0) {
        continue;
      }
    }

    const pnl = pArr[i] ?? 0;
    const prob = fArr[i] ?? 0;
    const y = yArr[i] ?? 0;

    const bucket = Math.min(INTRADAY_BUCKETS - 1, (((mArr[i] ?? 0) * INTRADAY_BUCKETS) / TRADING_DAY_MINUTES) | 0);
    const bin = Math.min(CALIBRATION_BINS - 1, (prob * CALIBRATION_BINS) | 0);
    const pClamped = prob < EPS ? EPS : prob > 1 - EPS ? 1 - EPS : prob;
    const diff = prob - y;

    matchedRows += 1;
    totalPnlUsd += pnl;
    totalNotionalM += nArr[i] ?? 0;
    regionSums[r] = (regionSums[r] ?? 0) + pnl;
    const idx = bucket * 3 + r;
    bucketRegionPnl[idx] = (bucketRegionPnl[idx] ?? 0) + pnl;

    binCounts[bin] = (binCounts[bin] ?? 0) + 1;
    binPredSum[bin] = (binPredSum[bin] ?? 0) + prob;
    binRealSum[bin] = (binRealSum[bin] ?? 0) + y;
    brierSum += diff * diff;
    logLossSum += -(y * Math.log(pClamped) + (1 - y) * Math.log(1 - pClamped));
  }

  return finalizePnlAggregation(matchedRows, totalPnlUsd, totalNotionalM, regionSums, bucketRegionPnl, binCounts, binPredSum, binRealSum, brierSum, logLossSum);
};

/** Convenience wrapper executing the live timed naive vs. columnar benchmark over the generated dataset. */
export const runLivePnlBenchmark = (
  rows: ReadonlyArray<PnlTickRow>,
  store: ColumnarPnlStore,
  iterations: number = DEFAULT_BENCHMARK_ITERATIONS,
): BenchmarkComparison => {
  return runMeasuredBenchmark(rows, store, aggregateNaiveRows, aggregateColumnarStore, iterations);
};
