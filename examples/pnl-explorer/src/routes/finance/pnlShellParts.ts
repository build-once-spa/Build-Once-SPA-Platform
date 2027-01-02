import {
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  SHELL_NAV_LABEL_KEY,
  resolveShellNavLabel,
  type GuidedTourStep,
} from '#shared';
import { PNL_ICONS } from '#pnl/components/pnlInteractions';
import { PNL_EXPLORER_LABEL_KEY, resolvePnlExplorerLabel } from './pnlCopy.ts';

/** Guided walkthrough steps for the Global Financial PnL & Forecast Time-Series Explorer. */
export const PNL_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  {
    id: 'run-benchmark',
    prompt: 'Click "Run Live 50K Benchmark"',
    why: 'Races plain JS objects against packed TypedArrays live in your browser using real milliseconds.',
    targetSelector: '#btn-hero-benchmark',
  },
  {
    id: 'slice-region',
    prompt: 'Filter by Region or Asset Class',
    why: 'Watch 50,000 rows re-aggregate instantly while keeping only ~26 visible rows in the page.',
    targetSelector: '#pnl-grid',
  },
  {
    id: 'switch-chart',
    prompt: 'Inspect the Calibration Curve tab',
    why: 'See whether predicted probabilities match actual outcomes along the ideal y = x diagonal.',
    targetSelector: '#pnl-charts',
  },
]);

/** Renders the PnL Explorer topbar and mobile navigation drawer. */
export const renderPnlTopbar = (dogfoodOpen: boolean): string => {
  return `
    <a class="skip-link" href="#top">${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.SKIP_TO_MAIN)}</a>
    <nav class="topbar" aria-label="${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.PRIMARY_NAV_ARIA)}">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${PNL_ICONS['trend']}</span>
          <span>Global PnL &amp; Forecast Explorer</span>
        </a>
        <div class="topnav">
          <a href="#pnl-grid">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_GRID_SHORT)}</a>
          <a href="#pnl-charts">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_CHARTS_SHORT)}</a>
          <a href="#columnar-benchmark">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_BENCHMARK_SHORT)}</a>
          <a href="#role-perspectives">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_ROLES_SHORT)}</a>
          <a href="https://build-once-spa-platform.web.app/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_CLINICAL_SHORT)}</a>
          <a href="https://build-once-spa-platform.web.app/defense/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_DEFENSE_SHORT)}</a>
          <a href="https://build-once-spa-platform.web.app/bio/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_BIO_SHORT)}</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">50K Ticks · Synthetic</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.OPEN_MENU_ARIA)}">${PNL_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.DRAWER_ARIA)}" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.DRAWER_TITLE)}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.CLOSE_MENU_ARIA)}">${PNL_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.MOBILE_NAV_ARIA)}">
        <a href="#pnl-grid">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_GRID_LONG)}</a>
        <a href="#pnl-charts">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_CHARTS_LONG)}</a>
        <a href="#columnar-benchmark">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_BENCHMARK_LONG)}</a>
        <a href="#role-perspectives">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_ROLES_LONG)}</a>
        <a href="https://build-once-spa-platform.web.app/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_CLINICAL_LONG)}</a>
        <a href="https://build-once-spa-platform.web.app/defense/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_DEFENSE_LONG)}</a>
        <a href="https://build-once-spa-platform.web.app/bio/">${resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.NAV_BIO_LONG)}</a>
      </nav>
    </aside>`;
};
