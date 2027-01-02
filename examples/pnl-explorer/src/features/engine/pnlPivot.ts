import type { ColumnarPnlStore, HierarchyDeskSummary, PnlFilterState } from '#pnl/shared/types';
import { ASSET_CLASS_LIST, REGION_LIST } from './pnlDataset.ts';

/** Aggregates Region -> Asset Class -> Desk pivot rollup metrics directly from the columnar TypedArray store. */
export const buildHierarchyPivot = (store: ColumnarPnlStore): ReadonlyArray<HierarchyDeskSummary> => {
  const deskCount = store.desks.length;
  const counts = new Int32Array(deskCount);
  const pnlSums = new Float64Array(deskCount);
  const notionalSums = new Float64Array(deskCount);
  const brierSums = new Float64Array(deskCount);

  const { length, deskCode, pnlUsd, notionalM, forecastProb, realized } = store;

  for (let i = 0; i < length; i += 1) {
    const d = deskCode[i] ?? 0;
    const diff = (forecastProb[i] ?? 0) - (realized[i] ?? 0);
    counts[d] = (counts[d] ?? 0) + 1;
    pnlSums[d] = (pnlSums[d] ?? 0) + (pnlUsd[i] ?? 0);
    notionalSums[d] = (notionalSums[d] ?? 0) + (notionalM[i] ?? 0);
    brierSums[d] = (brierSums[d] ?? 0) + diff * diff;
  }

  return store.desks.map((desk) => {
    const count = counts[desk.code] ?? 0;
    return {
      desk,
      count,
      pnlUsd: pnlSums[desk.code] ?? 0,
      notionalM: notionalSums[desk.code] ?? 0,
      brierScore: count > 0 ? (brierSums[desk.code] ?? 0) / count : 0,
    };
  });
};

/** Filters and sorts row indices into a compact Int32Array without allocating 50,000 JS row objects. */
export const buildFilteredSortedIndices = (store: ColumnarPnlStore, filter: PnlFilterState): Int32Array => {
  const regCode = filter.region !== 'ALL' ? REGION_LIST.indexOf(filter.region) : -1;
  const assetCode = filter.assetClass !== 'ALL' ? ASSET_CLASS_LIST.indexOf(filter.assetClass) : -1;
  const deskCode = filter.desk !== 'ALL' ? store.desks.findIndex((d) => d.name === filter.desk) : -1;
  const query = filter.searchQuery.trim().toLowerCase();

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

  const scratch = new Int32Array(store.length);
  let count = 0;
  const { regionCode, assetCode: aArr, deskCode: dArr, tickId } = store;

  for (let i = 0; i < store.length; i += 1) {
    if (regCode >= 0 && (regionCode[i] ?? 0) !== regCode) continue;
    if (assetCode >= 0 && (aArr[i] ?? 0) !== assetCode) continue;

    const d = dArr[i] ?? 0;
    if (deskCode >= 0 && d !== deskCode) continue;

    if (query) {
      if (numericQuery) {
        if (!String(tickId[i] ?? 0).includes(query)) continue;
      } else if ((deskMask & (1 << d)) === 0) {
        continue;
      }
    }

    scratch[count] = i;
    count += 1;
  }

  const indices = scratch.subarray(0, count);
  if (count <= 1 || (filter.sortKey === 'tickId' && filter.sortDir === 'asc')) {
    return indices;
  }

  const dir = filter.sortDir === 'asc' ? 1 : -1;
  const copy = new Int32Array(indices);
  const { minuteSlot, notionalM, pnlUsd, forecastProb, realized } = store;

  copy.sort((a, b) => {
    let cmp = 0;
    switch (filter.sortKey) {
      case 'tickId': cmp = (tickId[a] ?? 0) - (tickId[b] ?? 0);
        break;
      case 'region': cmp = (regionCode[a] ?? 0) - (regionCode[b] ?? 0);
        break;
      case 'assetClass': cmp = (aArr[a] ?? 0) - (aArr[b] ?? 0);
        break;
      case 'desk': cmp = (dArr[a] ?? 0) - (dArr[b] ?? 0);
        break;
      case 'minuteSlot': cmp = (minuteSlot[a] ?? 0) - (minuteSlot[b] ?? 0);
        break;
      case 'notionalM': cmp = (notionalM[a] ?? 0) - (notionalM[b] ?? 0);
        break;
      case 'pnlUsd': cmp = (pnlUsd[a] ?? 0) - (pnlUsd[b] ?? 0);
        break;
      case 'forecastProb': cmp = (forecastProb[a] ?? 0) - (forecastProb[b] ?? 0);
        break;
      case 'realized': cmp = (realized[a] ?? 0) - (realized[b] ?? 0);
        break;
    }
    return cmp !== 0 ? cmp * dir : a - b;
  });

  return copy;
};
