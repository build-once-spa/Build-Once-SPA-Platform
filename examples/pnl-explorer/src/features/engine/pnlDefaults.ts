import type { AssetClassId, RegionId } from '#pnl/shared/types';

/** Default timed pass count for the naive vs. columnar PnL benchmark. */
export const DEFAULT_BENCHMARK_ITERATIONS = 8;

/** Default fallback trading region label when indexing the region catalog. */
export const DEFAULT_REGION_LABEL: RegionId = 'Americas';

/** Default fallback asset class label when indexing the asset-class catalog. */
export const DEFAULT_ASSET_CLASS_LABEL: AssetClassId = 'Rates';
