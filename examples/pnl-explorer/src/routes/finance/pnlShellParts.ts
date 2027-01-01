import {
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  resolveShellNavLabel,
  type GuidedTourStep,
} from '#shared';
import { PNL_ICONS } from '#pnl/components/pnlInteractions';

/** Guided walkthrough steps for the Global Financial PnL & Forecast Time-Series Explorer. */
export const PNL_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  { id: 'run-benchmark', prompt: 'Click "Run Live 50K Benchmark"', why: 'Races plain JS objects against packed TypedArrays live in your browser using real milliseconds.', targetSelector: '#btn-hero-benchmark' },
  { id: 'slice-region', prompt: 'Filter by Region or Asset Class', why: 'Watch 50,000 rows re-aggregate instantly while keeping only ~26 visible rows in the page.', targetSelector: '#pnl-grid' },
  { id: 'switch-chart', prompt: 'Inspect the Calibration Curve tab', why: 'See whether predicted probabilities match actual outcomes along the ideal y = x diagonal.', targetSelector: '#pnl-charts' },
]);

/** Renders the PnL Explorer topbar and mobile navigation drawer. */
export const renderPnlTopbar = (dogfoodOpen: boolean): string => {
  return `
    <a class="skip-link" href="#top">${resolveShellNavLabel('shell.skipToMain')}</a>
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
          <a href="https://build-once-spa-platform.web.app/">Clinical ↗</a>
          <a href="https://build-once-spa-platform.web.app/defense/">Defense ↗</a>
          <a href="https://build-once-spa-platform.web.app/bio/">Bio ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">50K Ticks · Synthetic</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="${resolveShellNavLabel('shell.openMenuAria')}">${PNL_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Explorer Navigation" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel('shell.drawerTitle')}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel('shell.closeMenuAria')}">${PNL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="Mobile Explorer Navigation">
        <a href="#pnl-grid">50K Virtualized Pivot Grid</a>
        <a href="#pnl-charts">Intraday PnL &amp; Calibration</a>
        <a href="#columnar-benchmark">Naive vs. Columnar Benchmark</a>
        <a href="#role-perspectives">Role Perspectives</a>
        <a href="https://build-once-spa-platform.web.app/">Clinical Portal ↗</a>
        <a href="https://build-once-spa-platform.web.app/defense/">Defense FMV Console ↗</a>
        <a href="https://build-once-spa-platform.web.app/bio/">Bio-Imaging &amp; DNA Lab ↗</a>
      </nav>
    </aside>`;
};
