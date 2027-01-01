export { aggregateNaiveRows } from './naiveEngine.ts';
export { CALIBRATION_BINS, INTRADAY_BUCKETS, finalizePnlAggregation, runMeasuredBenchmark } from './pnlBenchmark.ts';
export {
  ASSET_CLASS_LIST,
  DEFAULT_TICK_COUNT,
  REGION_LIST,
  SYNTHETIC_DESK_CATALOG,
  TRADING_DAY_MINUTES,
  formatTradingMinute,
  generatePnlDatasets,
  type GeneratedPnlBundle,
} from './pnlDataset.ts';
export {
  DEFAULT_ASSET_CLASS_LABEL,
  DEFAULT_BENCHMARK_ITERATIONS,
  DEFAULT_REGION_LABEL,
} from './pnlDefaults.ts';
export { aggregateColumnarStore, runLivePnlBenchmark } from './pnlEngine.ts';
export { buildFilteredSortedIndices, buildHierarchyPivot } from './pnlPivot.ts';
export {
  VIRTUAL_OVERSCAN_ROWS,
  VIRTUAL_ROW_HEIGHT_PX,
  bindVirtualGridScroll,
  paintVirtualGridSlice,
  type VirtualWindowStats,
} from './pnlVirtualGrid.ts';
