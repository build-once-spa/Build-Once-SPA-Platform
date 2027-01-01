/** Typed copy keys for the Global PnL & Forecast Explorer shell, grid, charts, and proof sections. */
export const PNL_EXPLORER_LABEL_KEYS = [
  'pnl.proofSectionAria',
  'pnl.proofSectionHeading',
  'pnl.colTick',
  'pnl.colRegion',
  'pnl.colAsset',
  'pnl.colDesk',
  'pnl.colTime',
  'pnl.colNotional',
  'pnl.colPnl',
  'pnl.colPredP',
  'pnl.colOutcome',
  'pnl.deskRollupAria',
  'pnl.gridAria',
  'pnl.gridViewportAria',
  'pnl.chartsSectionAria',
  'pnl.chartsSectionHeading',
  'pnl.chartViewTablistAria',
  'pnl.chartTabSplit',
  'pnl.chartTabPnl',
  'pnl.chartTabCalibration',
  'pnl.intradayChartAria',
  'pnl.calibrationChartAria',
  'pnl.primaryNavAria',
  'pnl.navGridShort',
  'pnl.navChartsShort',
  'pnl.navBenchmarkShort',
  'pnl.navRolesShort',
  'pnl.navClinicalShort',
  'pnl.navDefenseShort',
  'pnl.navBioShort',
  'pnl.drawerAria',
  'pnl.mobileNavAria',
  'pnl.navGridLong',
  'pnl.navChartsLong',
  'pnl.navBenchmarkLong',
  'pnl.navRolesLong',
  'pnl.navClinicalLong',
  'pnl.navDefenseLong',
  'pnl.navBioLong',
] as const;

/** Union of valid PnL Explorer copy keys. */
export type PnlExplorerLabelKey = (typeof PNL_EXPLORER_LABEL_KEYS)[number];

/** Optional translator callback for localizing PnL Explorer UI copy. */
export type PnlExplorerTranslator = (key: PnlExplorerLabelKey) => string;

/** Default English copy catalog for the PnL Explorer routes and navigation chrome. */
export const DEFAULT_PNL_EXPLORER_LABELS: Readonly<Record<PnlExplorerLabelKey, string>> = Object.freeze({
  'pnl.proofSectionAria': 'Live Naive vs Columnar Benchmark and Build-Once Proof',
  'pnl.proofSectionHeading': '3. Live Measured Benchmark: Naive Row-Loop vs. Columnar TypedArray (50,000 Ticks)',
  'pnl.colTick': 'Tick',
  'pnl.colRegion': 'Region',
  'pnl.colAsset': 'Asset',
  'pnl.colDesk': 'Desk / Book',
  'pnl.colTime': 'Time',
  'pnl.colNotional': 'Notional',
  'pnl.colPnl': 'PnL (USD)',
  'pnl.colPredP': 'Pred P',
  'pnl.colOutcome': 'Outcome',
  'pnl.deskRollupAria': 'Desk Hierarchy Rollup',
  'pnl.gridAria': 'Virtualized 50,000-Row Multi-Region PnL Grid',
  'pnl.gridViewportAria': 'Scrollable 50,000-tick grid viewport',
  'pnl.chartsSectionAria': 'Synchronized Time-Series PnL and Forecast Calibration',
  'pnl.chartsSectionHeading': '2. Synchronized Intraday PnL &amp; Forecast Calibration Charts',
  'pnl.chartViewTablistAria': 'Chart View Selector',
  'pnl.chartTabSplit': 'Split Dual-View',
  'pnl.chartTabPnl': 'Intraday PnL',
  'pnl.chartTabCalibration': 'Calibration Curve',
  'pnl.intradayChartAria': 'Intraday Cumulative Multi-Region PnL Chart (X: 08:00 to 16:00, Y: cumulative USD)',
  'pnl.calibrationChartAria': 'Probabilistic Forecast Calibration Chart (10 deciles from 0–10% to 90–100%)',
  'pnl.primaryNavAria': 'Primary Financial Explorer Navigation',
  'pnl.navGridShort': '50K Grid',
  'pnl.navChartsShort': 'Charts',
  'pnl.navBenchmarkShort': 'Benchmark',
  'pnl.navRolesShort': 'Roles',
  'pnl.navClinicalShort': 'Clinical ↗',
  'pnl.navDefenseShort': 'Defense ↗',
  'pnl.navBioShort': 'Bio ↗',
  'pnl.drawerAria': 'Explorer Navigation',
  'pnl.mobileNavAria': 'Mobile Explorer Navigation',
  'pnl.navGridLong': '50K Virtualized Pivot Grid',
  'pnl.navChartsLong': 'Intraday PnL &amp; Calibration',
  'pnl.navBenchmarkLong': 'Naive vs. Columnar Benchmark',
  'pnl.navRolesLong': 'Role Perspectives',
  'pnl.navClinicalLong': 'Clinical Portal ↗',
  'pnl.navDefenseLong': 'Defense FMV Console ↗',
  'pnl.navBioLong': 'Bio-Imaging &amp; DNA Lab ↗',
});

const PNL_EXPLORER_KEY_SET: ReadonlySet<string> = new Set(PNL_EXPLORER_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known PnlExplorerLabelKey. */
export const isPnlExplorerLabelKey = (value: string): value is PnlExplorerLabelKey => {
  return PNL_EXPLORER_KEY_SET.has(value);
};

/** Resolves a PnL Explorer label via optional translator `t`, falling back to defaults. */
export const resolvePnlExplorerLabel = (
  key: PnlExplorerLabelKey,
  t?: PnlExplorerTranslator,
): string => {
  return t?.(key) ?? DEFAULT_PNL_EXPLORER_LABELS[key];
};
