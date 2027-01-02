/** Typed copy keys for the Global PnL & Forecast Explorer shell, grid, charts, and proof sections. */
export const PNL_EXPLORER_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  PROOF_SECTION_ARIA: 'pnl.proofSectionAria',
  PROOF_SECTION_HEADING: 'pnl.proofSectionHeading',
  COL_TICK: 'pnl.colTick',
  COL_REGION: 'pnl.colRegion',
  COL_ASSET: 'pnl.colAsset',
  COL_DESK: 'pnl.colDesk',
  COL_TIME: 'pnl.colTime',
  COL_NOTIONAL: 'pnl.colNotional',
  COL_PNL: 'pnl.colPnl',
  COL_PRED_P: 'pnl.colPredP',
  COL_OUTCOME: 'pnl.colOutcome',
  DESK_ROLLUP_ARIA: 'pnl.deskRollupAria',
  GRID_ARIA: 'pnl.gridAria',
  GRID_VIEWPORT_ARIA: 'pnl.gridViewportAria',
  CHARTS_SECTION_ARIA: 'pnl.chartsSectionAria',
  CHARTS_SECTION_HEADING: 'pnl.chartsSectionHeading',
  CHART_VIEW_TABLIST_ARIA: 'pnl.chartViewTablistAria',
  CHART_TAB_SPLIT: 'pnl.chartTabSplit',
  CHART_TAB_PNL: 'pnl.chartTabPnl',
  CHART_TAB_CALIBRATION: 'pnl.chartTabCalibration',
  INTRADAY_CHART_ARIA: 'pnl.intradayChartAria',
  CALIBRATION_CHART_ARIA: 'pnl.calibrationChartAria',
  PRIMARY_NAV_ARIA: 'pnl.primaryNavAria',
  NAV_GRID_SHORT: 'pnl.navGridShort',
  NAV_CHARTS_SHORT: 'pnl.navChartsShort',
  NAV_BENCHMARK_SHORT: 'pnl.navBenchmarkShort',
  NAV_ROLES_SHORT: 'pnl.navRolesShort',
  NAV_CLINICAL_SHORT: 'pnl.navClinicalShort',
  NAV_DEFENSE_SHORT: 'pnl.navDefenseShort',
  NAV_BIO_SHORT: 'pnl.navBioShort',
  DRAWER_ARIA: 'pnl.drawerAria',
  MOBILE_NAV_ARIA: 'pnl.mobileNavAria',
  NAV_GRID_LONG: 'pnl.navGridLong',
  NAV_CHARTS_LONG: 'pnl.navChartsLong',
  NAV_BENCHMARK_LONG: 'pnl.navBenchmarkLong',
  NAV_ROLES_LONG: 'pnl.navRolesLong',
  NAV_CLINICAL_LONG: 'pnl.navClinicalLong',
  NAV_DEFENSE_LONG: 'pnl.navDefenseLong',
  NAV_BIO_LONG: 'pnl.navBioLong',
} as const);

/** Union of valid PnL Explorer copy keys. */
export type PnlExplorerLabelKey = (typeof PNL_EXPLORER_LABEL_KEY)[keyof typeof PNL_EXPLORER_LABEL_KEY];

/** Optional translator callback for localizing PnL Explorer UI copy. */
export type PnlExplorerTranslator = (key: PnlExplorerLabelKey) => string;

/** Default English copy catalog for the PnL Explorer routes and navigation chrome. */
export const DEFAULT_PNL_EXPLORER_LABELS: Readonly<Record<PnlExplorerLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [PNL_EXPLORER_LABEL_KEY.PROOF_SECTION_ARIA]: 'Live Naive vs Columnar Benchmark and Build-Once Proof',
  [PNL_EXPLORER_LABEL_KEY.PROOF_SECTION_HEADING]: '3. Live Measured Benchmark: Naive Row-Loop vs. Columnar TypedArray (50,000 Ticks)',
  [PNL_EXPLORER_LABEL_KEY.COL_TICK]: 'Tick',
  [PNL_EXPLORER_LABEL_KEY.COL_REGION]: 'Region',
  [PNL_EXPLORER_LABEL_KEY.COL_ASSET]: 'Asset',
  [PNL_EXPLORER_LABEL_KEY.COL_DESK]: 'Desk / Book',
  [PNL_EXPLORER_LABEL_KEY.COL_TIME]: 'Time',
  [PNL_EXPLORER_LABEL_KEY.COL_NOTIONAL]: 'Notional',
  [PNL_EXPLORER_LABEL_KEY.COL_PNL]: 'PnL (USD)',
  [PNL_EXPLORER_LABEL_KEY.COL_PRED_P]: 'Pred P',
  [PNL_EXPLORER_LABEL_KEY.COL_OUTCOME]: 'Outcome',
  [PNL_EXPLORER_LABEL_KEY.DESK_ROLLUP_ARIA]: 'Desk Hierarchy Rollup',
  [PNL_EXPLORER_LABEL_KEY.GRID_ARIA]: 'Virtualized 50,000-Row Multi-Region PnL Grid',
  [PNL_EXPLORER_LABEL_KEY.GRID_VIEWPORT_ARIA]: 'Scrollable 50,000-tick grid viewport',
  [PNL_EXPLORER_LABEL_KEY.CHARTS_SECTION_ARIA]: 'Synchronized Time-Series PnL and Forecast Calibration',
  [PNL_EXPLORER_LABEL_KEY.CHARTS_SECTION_HEADING]: '2. Synchronized Intraday PnL &amp; Forecast Calibration Charts',
  [PNL_EXPLORER_LABEL_KEY.CHART_VIEW_TABLIST_ARIA]: 'Chart View Selector',
  [PNL_EXPLORER_LABEL_KEY.CHART_TAB_SPLIT]: 'Split Dual-View',
  [PNL_EXPLORER_LABEL_KEY.CHART_TAB_PNL]: 'Intraday PnL',
  [PNL_EXPLORER_LABEL_KEY.CHART_TAB_CALIBRATION]: 'Calibration Curve',
  [PNL_EXPLORER_LABEL_KEY.INTRADAY_CHART_ARIA]: 'Intraday Cumulative Multi-Region PnL Chart (X: 08:00 to 16:00, Y: cumulative USD)',
  [PNL_EXPLORER_LABEL_KEY.CALIBRATION_CHART_ARIA]: 'Probabilistic Forecast Calibration Chart (10 deciles from 0–10% to 90–100%)',
  [PNL_EXPLORER_LABEL_KEY.PRIMARY_NAV_ARIA]: 'Primary Financial Explorer Navigation',
  [PNL_EXPLORER_LABEL_KEY.NAV_GRID_SHORT]: '50K Grid',
  [PNL_EXPLORER_LABEL_KEY.NAV_CHARTS_SHORT]: 'Charts',
  [PNL_EXPLORER_LABEL_KEY.NAV_BENCHMARK_SHORT]: 'Benchmark',
  [PNL_EXPLORER_LABEL_KEY.NAV_ROLES_SHORT]: 'Roles',
  [PNL_EXPLORER_LABEL_KEY.NAV_CLINICAL_SHORT]: 'Clinical ↗',
  [PNL_EXPLORER_LABEL_KEY.NAV_DEFENSE_SHORT]: 'Defense ↗',
  [PNL_EXPLORER_LABEL_KEY.NAV_BIO_SHORT]: 'Bio ↗',
  [PNL_EXPLORER_LABEL_KEY.DRAWER_ARIA]: 'Explorer Navigation',
  [PNL_EXPLORER_LABEL_KEY.MOBILE_NAV_ARIA]: 'Mobile Explorer Navigation',
  [PNL_EXPLORER_LABEL_KEY.NAV_GRID_LONG]: '50K Virtualized Pivot Grid',
  [PNL_EXPLORER_LABEL_KEY.NAV_CHARTS_LONG]: 'Intraday PnL &amp; Calibration',
  [PNL_EXPLORER_LABEL_KEY.NAV_BENCHMARK_LONG]: 'Naive vs. Columnar Benchmark',
  [PNL_EXPLORER_LABEL_KEY.NAV_ROLES_LONG]: 'Role Perspectives',
  [PNL_EXPLORER_LABEL_KEY.NAV_CLINICAL_LONG]: 'Clinical Portal ↗',
  [PNL_EXPLORER_LABEL_KEY.NAV_DEFENSE_LONG]: 'Defense FMV Console ↗',
  [PNL_EXPLORER_LABEL_KEY.NAV_BIO_LONG]: 'Bio-Imaging &amp; DNA Lab ↗',
});

const PNL_EXPLORER_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(PNL_EXPLORER_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known PnlExplorerLabelKey. */
export const isPnlExplorerLabelKey = (value: unknown): value is PnlExplorerLabelKey => {
  return typeof value === 'string' && PNL_EXPLORER_KEY_SET.has(value);
};

/** Resolves a PnL Explorer label via optional translator `t`, falling back to defaults. */
export const resolvePnlExplorerLabel = (
  key: PnlExplorerLabelKey,
  t?: PnlExplorerTranslator,
): string => {
  return t?.(key) ?? DEFAULT_PNL_EXPLORER_LABELS[key];
};
