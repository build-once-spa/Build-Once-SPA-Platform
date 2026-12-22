import {
  FINANCE_GLOSSARY,
  FINANCE_PERSPECTIVES,
  createGuidedTourState,
  renderDemoGlossaryPanel,
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  renderGuidedTourBar,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  type DogfoodDrawerState,
  type GuidedTourState,
  type GuidedTourStep,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '../../shared/index.ts';
import { PNL_ICONS } from './pnlInteractions.ts';
import type { PnlNetworkProof } from './pnlNetworkProof.ts';
import { renderBenchmarkAndProofSection } from './pnlProofSection.ts';
import {
  escapePnlHtml,
  renderChartsSection,
  renderDeskPivotCards,
  renderVirtualGridShell,
} from './pnlSections.ts';
import {
  ASSET_CLASS_LIST,
  REGION_LIST,
  type BenchmarkComparison,
  type ChartViewMode,
  type HierarchyDeskSummary,
  type PnlAggregationResult,
  type PnlFilterState,
} from './pnlTypes.ts';

/** Immutable render snapshot for the Global Financial PnL & Forecast Time-Series Explorer. */
export interface PnlExplorerViewModel {
  readonly totalRows: number;
  readonly filter: PnlFilterState;
  readonly chartMode: ChartViewMode;
  readonly aggregation: PnlAggregationResult;
  readonly deskPivot: ReadonlyArray<HierarchyDeskSummary>;
  readonly benchmark: BenchmarkComparison;
  readonly networkProof: PnlNetworkProof;
  readonly browserPathname: string;
  readonly versionSha: string;
  readonly activeRole: RolePerspectiveId;
  readonly rolePerspectiveOpen?: boolean;
  readonly layout: ResolvedDisplayLayout;
  readonly dogfood: DogfoodDrawerState;
  readonly tour?: GuidedTourState;
}

const PNL_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  { id: 'run-benchmark', prompt: 'Click "Run Live 50K Benchmark"', why: 'Races plain JS objects against packed TypedArrays live in your browser using real milliseconds.', targetSelector: '#btn-hero-benchmark' },
  { id: 'slice-region', prompt: 'Filter by Region or Asset Class', why: 'Watch 50,000 rows re-aggregate instantly while keeping only ~26 visible rows in the page.', targetSelector: '#pnl-grid' },
  { id: 'switch-chart', prompt: 'Inspect the Calibration Curve tab', why: 'See whether predicted probabilities match actual outcomes along the ideal y = x diagonal.', targetSelector: '#pnl-charts' },
]);

function renderTopbar(dogfoodOpen: boolean): string {
  return `
    <a class="skip-link" href="#top">Skip to main content</a>
    <nav class="topbar" aria-label="Primary Financial Explorer Navigation">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${PNL_ICONS['trend']}</span>
          <span>Global PnL &amp; Forecast Explorer</span>
        </a>
        <div class="topnav">
          <a href="#pnl-grid">50K Grid</a>
          <a href="#pnl-charts">Charts</a>
          <a href="#columnar-benchmark">Benchmark</a>
          <a href="#role-perspectives">Roles</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/">Clinical ↗</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/defense/">Defense ↗</a>
          <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/bio/">Bio ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">50K Ticks · Synthetic</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Open navigation menu">${PNL_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Explorer Navigation" hidden>
      <div class="drawer-head">
        <strong>Navigation</strong>
        <button type="button" id="btn-close-drawer" aria-label="Close navigation menu">${PNL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="Mobile Explorer Navigation">
        <a href="#pnl-grid">50K Virtualized Pivot Grid</a>
        <a href="#pnl-charts">Intraday PnL &amp; Calibration</a>
        <a href="#columnar-benchmark">Naive vs. Columnar Benchmark</a>
        <a href="#role-perspectives">Role Perspectives</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/">Clinical Portal ↗</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/defense/">Defense FMV Console ↗</a>
        <a href="https://build-once-spa.github.io/Build-Once-SPA-Platform/bio/">Bio-Imaging &amp; DNA Lab ↗</a>
      </nav>
    </aside>`;
}

/** Pure HTML renderer for the Global Financial PnL & Forecast Time-Series Explorer. */
export function renderPnlExplorerHtml(vm: PnlExplorerViewModel): string {
  const regions: ReadonlyArray<'ALL' | (typeof REGION_LIST)[number]> = ['ALL', ...REGION_LIST];
  const assets: ReadonlyArray<'ALL' | (typeof ASSET_CLASS_LIST)[number]> = ['ALL', ...ASSET_CLASS_LIST];
  const tour = vm.tour ?? createGuidedTourState();

  return `
    ${renderTopbar(vm.dogfood.isOpen)}
    <main class="wrap" id="top">
      <header class="banner">
        <div>
          <div class="kicker">Build-Once-SPA-Platform · Clean-Room Synthetic Quant &amp; Forecasting Proof</div>
          <h1>Global Financial PnL &amp; Forecast Time-Series Explorer</h1>
          <p class="sub">Virtualized <strong>50,000-tick multi-region PnL pivot grid</strong> (Americas / EMEA / APAC → Asset Class → Desk), synchronized <strong>intraday cumulative PnL &amp; probabilistic forecast calibration curves</strong>, and a <strong>live measured naive vs. columnar TypedArray benchmark</strong> — compiled once and mounted cleanly at <code>/finance/</code>.</p>
        </div>
        <button type="button" class="primary" id="btn-hero-benchmark">${PNL_ICONS['zap']}<span>Run Live 50K Benchmark</span></button>
      </header>
      ${renderRolePerspectiveSection(
        FINANCE_PERSPECTIVES,
        vm.activeRole,
        '6-Role Stakeholder Deep Dive',
        'Switch personas (Designer → Staff Engineer → EM/PM → CTO → Founder/CEO → CS Researcher) to inspect columnar TypedArrays, 60fps virtualization, and build-once edge FinOps.',
        Boolean(vm.rolePerspectiveOpen),
      )}
      ${renderGuidedTourBar('Explore 50,000 Ticks & TypedArray Speed in 3 Clicks', PNL_TOUR_STEPS, tour)}
      <section class="cold-start-strip" aria-label="30-Second Guided Walk-In Proof">
        <div class="subhead-row">
          <strong>30-Second Guided Proof (Quant · Staff Engineer · CTO)</strong>
          <span class="pill">100% Synthetic · 0 Backend · Live SHA-256</span>
        </div>
        <div class="cold-steps">
          <div class="cold-step"><strong>1. Slice 50,000 Ticks at 60fps:</strong> Filter by Region, Asset Class, or Desk below and scroll the virtualized grid (~26 DOM rows mounted out of 50,000).</div>
          <div class="cold-step"><strong>2. Inspect Calibration:</strong> Watch both Intraday PnL and Probabilistic Calibration (Brier / Log-Loss / ECE) update live for every desk slice.</div>
          <div class="cold-step"><strong>3. Measure Real Speedup:</strong> Click <strong>Run Live 50K Benchmark</strong> to time JS object-row loops vs. kdb+/pandas-style TypedArrays in your browser.</div>
        </div>
      </section>
      <section class="panel" id="pnl-grid" aria-label="Multi-Region Financial PnL Pivot Grid">
        <div class="subhead-row">
          <h2>1. Multi-Region Hierarchy Pivot &amp; 50,000-Row Virtualized Grid</h2>
          <span id="vgrid-status" class="http-pill" aria-live="polite">Initializing 50,000 rows...</span>
        </div>
        <div class="filter-bar">
          <div class="btn-row" role="tablist" aria-label="Region Filter">
            ${regions.map((r) => {
              const on = vm.filter.region === r;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-region-tab="${r}">${r === 'ALL' ? 'All Regions' : r}</button>`;
            }).join('')}
          </div>
          <div class="btn-row" role="tablist" aria-label="Asset Class Filter">
            ${assets.map((a) => {
              const on = vm.filter.assetClass === a;
              return `<button type="button" role="tab" tabindex="${on ? '0' : '-1'}" aria-selected="${on}" class="${on ? 'active' : ''}" data-asset-tab="${a}">${a === 'ALL' ? 'All Assets' : a}</button>`;
            }).join('')}
          </div>
          <input id="pnl-search" class="search-input" type="search" value="${escapePnlHtml(vm.filter.searchQuery)}" placeholder="Filter desk, asset, or tick #..." aria-label="Search ticks by desk, asset class, or tick ID" />
          ${vm.filter.desk !== 'ALL' || vm.filter.searchQuery ? '<button type="button" id="btn-reset-filters">Reset Filters</button>' : ''}
        </div>
        ${renderDeskPivotCards(vm.deskPivot, vm.filter)}
        ${renderVirtualGridShell(vm.filter)}
      </section>
      ${renderChartsSection(vm.aggregation, vm.chartMode)}
      ${renderBenchmarkAndProofSection(vm.benchmark, vm.networkProof, vm.browserPathname, vm.versionSha)}
      ${renderDemoGlossaryPanel(
        FINANCE_GLOSSARY,
        'Terminology & Plain-English Reference',
        'Formal expansions & clear meanings for PnL, columnar TypedArrays & forecast calibration',
      )}
    </main>
    ${renderLayoutDogfoodDrawer(vm.layout, vm.dogfood)}
  `;
}
