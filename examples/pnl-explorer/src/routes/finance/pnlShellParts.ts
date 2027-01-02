import {
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  resolveShellNavLabel,
  type GuidedTourStep,
} from '#shared';
import { PNL_ICONS } from '#pnl/components/pnlInteractions';
import { resolvePnlExplorerLabel } from './pnlCopy.ts';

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
    <nav class="topbar" aria-label="${resolvePnlExplorerLabel('pnl.primaryNavAria')}">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${PNL_ICONS['trend']}</span>
          <span>Global PnL &amp; Forecast Explorer</span>
        </a>
        <div class="topnav">
          <a href="#pnl-grid">${resolvePnlExplorerLabel('pnl.navGridShort')}</a>
          <a href="#pnl-charts">${resolvePnlExplorerLabel('pnl.navChartsShort')}</a>
          <a href="#columnar-benchmark">${resolvePnlExplorerLabel('pnl.navBenchmarkShort')}</a>
          <a href="#role-perspectives">${resolvePnlExplorerLabel('pnl.navRolesShort')}</a>
          <a href="https://build-once-spa-platform.web.app/">${resolvePnlExplorerLabel('pnl.navClinicalShort')}</a>
          <a href="https://build-once-spa-platform.web.app/defense/">${resolvePnlExplorerLabel('pnl.navDefenseShort')}</a>
          <a href="https://build-once-spa-platform.web.app/bio/">${resolvePnlExplorerLabel('pnl.navBioShort')}</a>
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
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="${resolvePnlExplorerLabel('pnl.drawerAria')}" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel('shell.drawerTitle')}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel('shell.closeMenuAria')}">${PNL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="${resolvePnlExplorerLabel('pnl.mobileNavAria')}">
        <a href="#pnl-grid">${resolvePnlExplorerLabel('pnl.navGridLong')}</a>
        <a href="#pnl-charts">${resolvePnlExplorerLabel('pnl.navChartsLong')}</a>
        <a href="#columnar-benchmark">${resolvePnlExplorerLabel('pnl.navBenchmarkLong')}</a>
        <a href="#role-perspectives">${resolvePnlExplorerLabel('pnl.navRolesLong')}</a>
        <a href="https://build-once-spa-platform.web.app/">${resolvePnlExplorerLabel('pnl.navClinicalLong')}</a>
        <a href="https://build-once-spa-platform.web.app/defense/">${resolvePnlExplorerLabel('pnl.navDefenseLong')}</a>
        <a href="https://build-once-spa-platform.web.app/bio/">${resolvePnlExplorerLabel('pnl.navBioLong')}</a>
      </nav>
    </aside>`;
};
