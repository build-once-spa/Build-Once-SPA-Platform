export { mountPnlExplorer } from './app/pnlApp.ts';
export { drawCalibrationChart } from './features/charts/index.ts';
export { drawIntradayPnlChart } from './features/charts/index.ts';
export {
  ASSET_CLASS_LIST,
  DEFAULT_TICK_COUNT,
  REGION_LIST,
  SYNTHETIC_DESK_CATALOG,
  TRADING_DAY_MINUTES,
  aggregateColumnarStore,
  aggregateNaiveRows,
  bindVirtualGridScroll,
  buildFilteredSortedIndices,
  buildHierarchyPivot,
  formatTradingMinute,
  generatePnlDatasets,
  paintVirtualGridSlice,
  runLivePnlBenchmark,
  type GeneratedPnlBundle,
  type VirtualWindowStats,
} from './features/engine/index.ts';
export { renderPnlExplorerHtml, type PnlExplorerViewModel } from './app/pnlRender.ts';
export type {
  AssetClassId,
  BenchmarkComparison,
  CalibrationBin,
  ChartViewMode,
  ColumnarPnlStore,
  DeskCatalogEntry,
  HierarchyDeskSummary,
  IntradayPnlBucket,
  PnlAggregationResult,
  PnlFilterState,
  PnlSortKey,
  PnlTickRow,
  RegionId,
  SortDirection,
} from './shared/types.ts';
