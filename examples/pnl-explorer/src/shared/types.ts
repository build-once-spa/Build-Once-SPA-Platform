/** Trading region hierarchy root level. */
export type RegionId = 'Americas' | 'EMEA' | 'APAC';

/** Institutional asset-class hierarchy second level. */
export type AssetClassId = 'Rates' | 'FX' | 'Equities' | 'Credit';

/** Sortable column identifier for the 50,000-row virtualized PnL grid. */
export type PnlSortKey = 'tickId' | 'region' | 'assetClass' | 'desk' | 'minuteSlot' | 'notionalM' | 'pnlUsd' | 'forecastProb' | 'realized';

/** Sort direction for the virtualized grid. */
export type SortDirection = 'asc' | 'desc';

/** Active chart layout mode for the synchronized time-series & calibration view. */
export type ChartViewMode = 'split' | 'pnl' | 'calibration';

/** Synthetic desk descriptor mapping integer desk code to Region and AssetClass. */
export interface DeskCatalogEntry {
  readonly code: number;
  readonly name: string;
  readonly regionCode: number;
  readonly assetCode: number;
  readonly region: RegionId;
  readonly assetClass: AssetClassId;
}

/** Object-per-row tick representation used by the naive row-loop baseline. */
export interface PnlTickRow {
  readonly tickId: number;
  readonly region: RegionId;
  readonly assetClass: AssetClassId;
  readonly desk: string;
  readonly minuteSlot: number;
  readonly notionalM: number;
  readonly pnlUsd: number;
  readonly forecastProb: number;
  readonly realized: 0 | 1;
}

/** Columnar TypedArray (kdb+/pandas-style Structure-of-Arrays) storage for zero-GC scans. */
export interface ColumnarPnlStore {
  readonly length: number;
  readonly tickId: Int32Array;
  readonly regionCode: Uint8Array;
  readonly assetCode: Uint8Array;
  readonly deskCode: Uint8Array;
  readonly minuteSlot: Uint16Array;
  readonly notionalM: Float64Array;
  readonly pnlUsd: Float64Array;
  readonly forecastProb: Float32Array;
  readonly realized: Uint8Array;
  readonly byteLength: number;
  readonly desks: ReadonlyArray<DeskCatalogEntry>;
}

/** Intraday bucketed cumulative PnL point across all 3 trading regions. */
export interface IntradayPnlBucket {
  readonly bucketIndex: number;
  readonly timeLabel: string;
  readonly americasCumUsd: number;
  readonly emeaCumUsd: number;
  readonly apacCumUsd: number;
  readonly totalCumUsd: number;
}

/** Single decile reliability bin comparing mean predicted probability vs. realized outcome rate. */
export interface CalibrationBin {
  readonly binIndex: number;
  readonly rangeLabel: string;
  readonly count: number;
  readonly meanPredicted: number;
  readonly realizedRate: number;
}

/** Aggregated analytics output shared identically by naive and columnar engines. */
export interface PnlAggregationResult {
  readonly matchedRows: number;
  readonly totalPnlUsd: number;
  readonly totalNotionalM: number;
  readonly regionPnlUsd: readonly [number, number, number];
  readonly intradaySeries: ReadonlyArray<IntradayPnlBucket>;
  readonly calibrationBins: ReadonlyArray<CalibrationBin>;
  readonly brierScore: number;
  readonly logLoss: number;
  readonly expectedCalibrationError: number;
}

/** Live wall-clock and footprint benchmark comparing naive object-row loops against columnar TypedArrays. */
export interface BenchmarkComparison {
  readonly rowCount: number;
  readonly iterations: number;
  readonly naiveMs: number;
  readonly columnarMs: number;
  readonly speedupRatio: number;
  readonly naiveRowsPerSec: number;
  readonly columnarRowsPerSec: number;
  readonly columnarBytes: number;
  readonly naiveEstimatedBytes: number;
  readonly maxDeltaUsd: number;
  readonly equivalent: boolean;
}

/** Multi-region -> Asset Class -> Desk pivot summary row. */
export interface HierarchyDeskSummary {
  readonly desk: DeskCatalogEntry;
  readonly count: number;
  readonly pnlUsd: number;
  readonly notionalM: number;
  readonly brierScore: number;
}

/** Active grid and chart filter query. */
export interface PnlFilterState {
  region: RegionId | 'ALL';
  assetClass: AssetClassId | 'ALL';
  desk: string | 'ALL';
  searchQuery: string;
  sortKey: PnlSortKey;
  sortDir: SortDirection;
}
