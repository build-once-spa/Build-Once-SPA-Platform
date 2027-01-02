import type { AssetClassId, ColumnarPnlStore, DeskCatalogEntry, PnlTickRow, RegionId } from '#pnl/shared/types';
import { DEFAULT_ASSET_CLASS_LABEL, DEFAULT_REGION_LABEL } from './pnlDefaults.ts';

/** Canonical trading regions indexed 0..2 for compact TypedArray encoding. */
export const REGION_LIST: readonly RegionId[] = Object.freeze(['Americas', 'EMEA', 'APAC']);

/** Canonical asset classes indexed 0..3 for compact TypedArray encoding. */
export const ASSET_CLASS_LIST: readonly AssetClassId[] = Object.freeze(['Rates', 'FX', 'Equities', 'Credit']);

/** Default synthetic institutional tick volume proving 60fps virtualization & columnar throughput. */
export const DEFAULT_TICK_COUNT = 50_000;

/** Total intraday trading minutes (08:00 to 16:00 = 480 minutes). */
export const TRADING_DAY_MINUTES = 480;

const RAW_SYNTHETIC_DESKS: ReadonlyArray<DeskCatalogEntry> = [
  { code: 0, name: 'NY-UST-Rates', regionCode: 0, assetCode: 0, region: 'Americas', assetClass: 'Rates' },
  { code: 1, name: 'NY-G10-FX', regionCode: 0, assetCode: 1, region: 'Americas', assetClass: 'FX' },
  { code: 2, name: 'NY-Index-Vol', regionCode: 0, assetCode: 2, region: 'Americas', assetClass: 'Equities' },
  { code: 3, name: 'NY-IG-Credit', regionCode: 0, assetCode: 3, region: 'Americas', assetClass: 'Credit' },
  { code: 4, name: 'LDN-EUR-Swaps', regionCode: 1, assetCode: 0, region: 'EMEA', assetClass: 'Rates' },
  { code: 5, name: 'LDN-Spot-FX', regionCode: 1, assetCode: 1, region: 'EMEA', assetClass: 'FX' },
  { code: 6, name: 'LDN-Euro-Eq', regionCode: 1, assetCode: 2, region: 'EMEA', assetClass: 'Equities' },
  { code: 7, name: 'LDN-HY-Credit', regionCode: 1, assetCode: 3, region: 'EMEA', assetClass: 'Credit' },
  { code: 8, name: 'TYO-JGB-Rates', regionCode: 2, assetCode: 0, region: 'APAC', assetClass: 'Rates' },
  { code: 9, name: 'SGP-EM-FX', regionCode: 2, assetCode: 1, region: 'APAC', assetClass: 'FX' },
  { code: 10, name: 'HKG-DeltaOne', regionCode: 2, assetCode: 2, region: 'APAC', assetClass: 'Equities' },
  { code: 11, name: 'SYD-Corp-Credit', regionCode: 2, assetCode: 3, region: 'APAC', assetClass: 'Credit' },
];

/** Clean-room synthetic institutional trading desks spanning Americas, EMEA, and APAC. */
export const SYNTHETIC_DESK_CATALOG: ReadonlyArray<DeskCatalogEntry> = Object.freeze(
  RAW_SYNTHETIC_DESKS.map((entry) => Object.freeze(entry)),
);

/** Paired row-object and columnar TypedArray datasets generated from the exact same deterministic seed. */
export interface GeneratedPnlBundle {
  readonly rows: ReadonlyArray<PnlTickRow>;
  readonly columnar: ColumnarPnlStore;
}

const createMulberry32 = (seed: number): () => number => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Formats an intraday minute offset (0..479) into `HH:MM` market timestamp. */
export const formatTradingMinute = (minuteSlot: number): string => {
  const clamped = Math.max(0, Math.min(TRADING_DAY_MINUTES, Math.floor(minuteSlot)));
  const totalMinutes = 8 * 60 + clamped;
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

/** Deterministically generates clean-room synthetic PnL ticks in both JS object-row and columnar TypedArray layouts. */
export const generatePnlDatasets = (rowCount: number = DEFAULT_TICK_COUNT, seed: number = 0x20260418): GeneratedPnlBundle => {
  const safeCount = Math.max(100, Math.floor(rowCount));
  const rand = createMulberry32(seed);
  const firstDesk = SYNTHETIC_DESK_CATALOG[0];
  if (!firstDesk) throw new Error('SYNTHETIC_DESK_CATALOG must not be empty');

  const tickId = new Int32Array(safeCount);
  const regionCode = new Uint8Array(safeCount);
  const assetCode = new Uint8Array(safeCount);
  const deskCode = new Uint8Array(safeCount);
  const minuteSlot = new Uint16Array(safeCount);

  const notionalM = new Float64Array(safeCount);
  const pnlUsd = new Float64Array(safeCount);
  const forecastProb = new Float32Array(safeCount);
  const realized = new Uint8Array(safeCount);
  const rows: PnlTickRow[] = new Array(safeCount);
  const deskBias = [44, 28, 62, -18, 31, -12, 48, 22, 19, 36, 52, -14];

  for (let i = 0; i < safeCount; i += 1) {
    const dCode = Math.floor(rand() * SYNTHETIC_DESK_CATALOG.length);
    const desk = SYNTHETIC_DESK_CATALOG[dCode] ?? firstDesk;
    const min = Math.floor((i / safeCount) * TRADING_DAY_MINUTES);
    const notional = Math.round((0.8 + rand() * 24.2) * 100) / 100;

    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const drift = (deskBias[dCode] ?? 0) + Math.sin((min / TRADING_DAY_MINUTES) * Math.PI * 2 + desk.regionCode) * 26;
    const pnl = Math.round((drift + normal * (140 + notional * 11)) * 100) / 100;

    const rawProb = 0.05 + rand() * 0.9;
    const roundedProb = Math.round(rawProb * 1000) / 1000;
    const trueProb = Math.min(0.97, Math.max(0.03, roundedProb + (desk.regionCode === 1 ? -0.015 : 0.01)));
    const outcome: 0 | 1 = rand() < trueProb ? 1 : 0;
    const idVal = 100_000 + i;

    tickId[i] = idVal;
    regionCode[i] = desk.regionCode;
    assetCode[i] = desk.assetCode;
    deskCode[i] = desk.code;
    minuteSlot[i] = min;

    notionalM[i] = notional;
    pnlUsd[i] = pnl;
    forecastProb[i] = roundedProb;
    realized[i] = outcome;

    rows[i] = {
      tickId: idVal,
      region: REGION_LIST[desk.regionCode] ?? DEFAULT_REGION_LABEL,
      assetClass: ASSET_CLASS_LIST[desk.assetCode] ?? DEFAULT_ASSET_CLASS_LABEL,
      desk: desk.name,
      minuteSlot: min,
      notionalM: notional,
      pnlUsd: pnl,
      forecastProb: forecastProb[i] ?? roundedProb,
      realized: outcome,
    };
  }

  const byteLength =
    tickId.byteLength + regionCode.byteLength + assetCode.byteLength + deskCode.byteLength +
    minuteSlot.byteLength + notionalM.byteLength + pnlUsd.byteLength + forecastProb.byteLength + realized.byteLength;

  return {
    rows,
    columnar: {
      length: safeCount,
      tickId,
      regionCode,
      assetCode,
      deskCode,
      minuteSlot,
      notionalM,
      pnlUsd,
      forecastProb,
      realized,
      byteLength,
      desks: SYNTHETIC_DESK_CATALOG,
    },
  };
};
