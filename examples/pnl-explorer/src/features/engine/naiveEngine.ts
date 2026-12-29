import type { PnlAggregationResult, PnlFilterState, PnlTickRow } from '#pnl/shared/types';
import { CALIBRATION_BINS, INTRADAY_BUCKETS, finalizePnlAggregation } from './pnlBenchmark.ts';
import { TRADING_DAY_MINUTES } from './pnlDataset.ts';

const EPS = 1e-7;

/** Naive idiomatic JS object-row pipeline (.filter() + string-keyed maps + object property lookups). */
export const aggregateNaiveRows = (rows: ReadonlyArray<PnlTickRow>, filter?: Partial<PnlFilterState>): PnlAggregationResult => {
  const regFilter = filter?.region && filter.region !== 'ALL' ? filter.region : null;
  const assetFilter = filter?.assetClass && filter.assetClass !== 'ALL' ? filter.assetClass : null;
  const deskFilter = filter?.desk && filter.desk !== 'ALL' ? filter.desk : null;
  const query = (filter?.searchQuery ?? '').trim().toLowerCase();

  const matching = rows.filter((row) => {
    if (regFilter && row.region !== regFilter) return false;
    if (assetFilter && row.assetClass !== assetFilter) return false;
    if (deskFilter && row.desk !== deskFilter) return false;
    if (query && !`${row.tickId} ${row.region} ${row.assetClass} ${row.desk}`.toLowerCase().includes(query)) return false;
    return true;
  });

  const regionMap: Record<string, number> = { Americas: 0, EMEA: 0, APAC: 0 };
  const bucketMap = new Map<string, number>();
  const binCounts = new Int32Array(CALIBRATION_BINS);
  const binPredSum = new Float64Array(CALIBRATION_BINS);
  const binRealSum = new Float64Array(CALIBRATION_BINS);

  let totalPnlUsd = 0;
  let totalNotionalM = 0;
  let brierSum = 0;
  let logLossSum = 0;

  for (const row of matching) {
    const bucket = Math.min(INTRADAY_BUCKETS - 1, Math.floor((row.minuteSlot / TRADING_DAY_MINUTES) * INTRADAY_BUCKETS));
    const bin = Math.min(CALIBRATION_BINS - 1, Math.floor(row.forecastProb * CALIBRATION_BINS));
    const p = Math.min(1 - EPS, Math.max(EPS, row.forecastProb));
    const diff = row.forecastProb - row.realized;
    const bKey = `${bucket}:${row.region}`;

    totalPnlUsd += row.pnlUsd;
    totalNotionalM += row.notionalM;
    regionMap[row.region] = (regionMap[row.region] ?? 0) + row.pnlUsd;
    bucketMap.set(bKey, (bucketMap.get(bKey) ?? 0) + row.pnlUsd);

    binCounts[bin] = (binCounts[bin] ?? 0) + 1;
    binPredSum[bin] = (binPredSum[bin] ?? 0) + row.forecastProb;
    binRealSum[bin] = (binRealSum[bin] ?? 0) + row.realized;
    brierSum += diff * diff;
    logLossSum += -(row.realized * Math.log(p) + (1 - row.realized) * Math.log(1 - p));
  }

  const regionSums = new Float64Array([regionMap['Americas'] ?? 0, regionMap['EMEA'] ?? 0, regionMap['APAC'] ?? 0]);
  const bucketRegionPnl = new Float64Array(INTRADAY_BUCKETS * 3);

  for (let b = 0; b < INTRADAY_BUCKETS; b += 1) {
    bucketRegionPnl[b * 3] = bucketMap.get(`${b}:Americas`) ?? 0;
    bucketRegionPnl[b * 3 + 1] = bucketMap.get(`${b}:EMEA`) ?? 0;
    bucketRegionPnl[b * 3 + 2] = bucketMap.get(`${b}:APAC`) ?? 0;
  }

  return finalizePnlAggregation(matching.length, totalPnlUsd, totalNotionalM, regionSums, bucketRegionPnl, binCounts, binPredSum, binRealSum, brierSum, logLossSum);
};
