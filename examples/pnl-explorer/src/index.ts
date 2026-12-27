export { mountPnlExplorer } from './pnlApp.ts';
export { drawCalibrationChart } from './pnlCalibrationChart.ts';
export { drawIntradayPnlChart } from './pnlCharts.ts';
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
} from './engine/index.ts';
export { renderPnlExplorerHtml, type PnlExplorerViewModel } from './pnlRender.ts';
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
} from './types.ts';
