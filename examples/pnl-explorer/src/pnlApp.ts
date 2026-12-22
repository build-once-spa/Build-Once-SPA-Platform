import { resolveBasePath, resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import {
  FINANCE_GLOSSARY,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
  bindDemoThemeToggle,
  bindGuidedTourBar,
  bindInPageSectionNav,
  bindLayoutDogfoodDrawer,
  bindRolePerspectiveTabs,
  createGuidedTourState,
  createInitialDogfoodState,
  detectDisplayDeviceContext,
  ensureHeadStylesheet,
  markTourStepComplete,
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
  type RolePerspectiveId,
} from '../../shared/index.ts';
import { bindPnlControls } from './pnlBindings.ts';
import { drawCalibrationChart } from './pnlCalibrationChart.ts';
import { drawIntradayPnlChart } from './pnlCharts.ts';
import { DEFAULT_TICK_COUNT, generatePnlDatasets } from './pnlDataset.ts';
import { aggregateColumnarStore, runLivePnlBenchmark } from './pnlEngine.ts';
import { bindPnlMobileDrawer, bindPnlRovingTablists } from './pnlInteractions.ts';
import { runPnlNetworkProbe, type PnlNetworkProof } from './pnlNetworkProof.ts';
import { buildFilteredSortedIndices, buildHierarchyPivot } from './pnlPivot.ts';
import { renderPnlExplorerHtml } from './pnlRender.ts';
import { PNL_EXPLORER_STYLES } from './pnlStyles.ts';
import type { ChartViewMode, PnlFilterState } from './pnlTypes.ts';
import { bindVirtualGridScroll } from './pnlVirtualGrid.ts';

/** Boots the clean-room 50K-row Financial PnL & Forecast Time-Series Explorer at /finance/. */
export function mountPnlExplorer(rootEl: HTMLElement | null): void {
  if (!rootEl) return;

  ensureHeadStylesheet('pnl-explorer-styles', PNL_EXPLORER_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  const dataset = generatePnlDatasets(DEFAULT_TICK_COUNT);
  const deskPivot = buildHierarchyPivot(dataset.columnar);
  const realBasePath = resolveBasePath();

  const filter: PnlFilterState = {
    region: 'ALL',
    assetClass: 'ALL',
    desk: 'ALL',
    searchQuery: '',
    sortKey: 'tickId',
    sortDir: 'asc',
  };

  let chartMode: ChartViewMode = 'split';
  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;
  let benchmark = runLivePnlBenchmark(dataset.rows, dataset.columnar, 4);
  let versionSha = 'loading version.json...';

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => {};
  let cleanupDogfood: () => void = () => {};
  let cleanupTheme: () => void = () => {};
  let disposeVirtual: () => void = () => {};

  let networkProof: PnlNetworkProof = {
    brokenUrl: '/assets/pnl-explorer.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/pnl-explorer.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupTheme();
    disposeVirtual();

    const browserPathname = typeof location !== 'undefined' ? location.pathname : realBasePath;
    const aggregation = aggregateColumnarStore(dataset.columnar, filter);
    const filteredIndices = buildFilteredSortedIndices(dataset.columnar, filter);

    rootEl.innerHTML = renderPnlExplorerHtml({
      totalRows: dataset.columnar.length,
      filter,
      chartMode,
      aggregation,
      deskPivot,
      benchmark,
      networkProof,
      browserPathname,
      versionSha,
      activeRole,
      rolePerspectiveOpen,
      layout: displayCtrl.getLayout(),
      dogfood,
      tour,
    });

    const vgrid = bindVirtualGridScroll(
      rootEl.querySelector<HTMLElement>('#vgrid-viewport'),
      rootEl.querySelector<HTMLElement>('#vgrid-spacer'),
      rootEl.querySelector<HTMLElement>('#vgrid-rows'),
      rootEl.querySelector<HTMLElement>('#vgrid-status'),
      dataset.columnar,
      () => filteredIndices,
    );
    disposeVirtual = vgrid.dispose;

    drawIntradayPnlChart(rootEl.querySelector<HTMLCanvasElement>('#canvas-intraday-pnl'), aggregation.intradaySeries);
    drawCalibrationChart(rootEl.querySelector<HTMLCanvasElement>('#canvas-calibration'), aggregation.calibrationBins);

    bindPnlControls(rootEl, filter, {
      onFilterChange: () => {
        if (filter.region !== 'ALL' || filter.assetClass !== 'ALL' || filter.desk !== 'ALL') {
          markTourStepComplete(tour, 'slice-region');
        }
        render();
      },
      onChartModeChange: (next) => {
        chartMode = next;
        markTourStepComplete(tour, 'switch-chart');
        render();
      },
      onRerunBenchmark: (scrollIntoView) => {
        benchmark = runLivePnlBenchmark(dataset.rows, dataset.columnar, 8);
        markTourStepComplete(tour, 'run-benchmark');
        render();
        if (scrollIntoView) rootEl.querySelector('#columnar-benchmark')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
      onFocusRestore: (sel) => { pendingFocusSelector = sel; },
    });

    bindGuidedTourBar(rootEl, tour, render);
    const onRoleChange = (nextRole: RolePerspectiveId): void => { activeRole = nextRole; render(); };
    bindRolePerspectiveTabs(
      rootEl,
      onRoleChange,
      (sel) => { pendingFocusSelector = sel; },
      (open) => { rolePerspectiveOpen = open; },
    );

    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, FINANCE_GLOSSARY);
    bindPnlRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });
    cleanupDrawer = bindPnlMobileDrawer(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  render();
  void runPnlNetworkProbe(realBasePath).then((p) => { networkProof = p; render(); });

  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      versionSha = d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-finance-sha';
      render();
    })
    .catch(() => { versionSha = 'offline-bundle'; render(); });
}

if (typeof document !== 'undefined') {
  mountPnlExplorer(document.getElementById('pnl-root'));
}
