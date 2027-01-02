import { createClientRouter } from '@build-once-spa/client-router';
import {
  DEMO_CINEMA_TOKEN_STYLES,
  FINANCE_GLOSSARY,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
  bindDemoDevToolsDock,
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
  createActionRunState,
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
  type ActionRunStamp,
  type RolePerspectiveId,
} from '#shared';
import {
  DEFAULT_TICK_COUNT,
  aggregateColumnarStore,
  bindVirtualGridScroll,
  buildFilteredSortedIndices,
  buildHierarchyPivot,
  generatePnlDatasets,
  runLivePnlBenchmark,
} from '../features/engine/index.ts';
import { createInitialPnlFilter, createInitialPnlProof, loadPnlLiveProof } from './pnlAppHelpers.ts';
import { bindPnlControls } from '../routes/finance/pnlBindings.ts';
import { createPnlBenchmarkController } from '../routes/finance/pnlBenchmarkAction.ts';
import { drawCalibrationChart } from '../features/charts/index.ts';
import { drawIntradayPnlChart } from '../features/charts/index.ts';
import { bindPnlMobileDrawer, bindPnlRovingTablists } from '../components/pnlInteractions.ts';
import type { PnlNetworkProof } from '../shared/api/pnlNetworkProof.ts';
import { renderPnlExplorerHtml } from './pnlRender.ts';
import { PNL_EXPLORER_STYLES } from '../shared/styles/pnlStyles.ts';
import type { ChartViewMode } from '../shared/types.ts';

/** Boots the clean-room 50K-row Financial PnL & Forecast Time-Series Explorer at /finance/. */
export const mountPnlExplorer = (rootEl: HTMLElement | null): void => {
  if (!rootEl) return;

  ensureHeadStylesheet('demo-cinema-tokens', DEMO_CINEMA_TOKEN_STYLES);
  ensureHeadStylesheet('pnl-explorer-styles', PNL_EXPLORER_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();

  const dataset = generatePnlDatasets(DEFAULT_TICK_COUNT);
  const deskPivot = buildHierarchyPivot(dataset.columnar);
  const router = createClientRouter();
  const realBasePath = router.basePath;
  const initialRoute = router.resolveCurrent();
  const filter = createInitialPnlFilter();

  let chartMode: ChartViewMode = 'split';
  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;
  let benchmark = runLivePnlBenchmark(dataset.rows, dataset.columnar, 4);
  let benchmarkRunStamp: ActionRunStamp | null = null;
  let versionSha = 'loading version.json...';

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => { };
  let cleanupDogfood: () => void = () => { };
  let cleanupDevTools: () => void = () => { };

  let cleanupTheme: () => void = () => { };
  let disposeVirtual: () => void = () => { };
  let networkProof: PnlNetworkProof = createInitialPnlProof(realBasePath);
  const benchmarkAction = createPnlBenchmarkController({
    rootEl,
    state: createActionRunState(),
    compute: () => runLivePnlBenchmark(dataset.rows, dataset.columnar, 8),
    onBenchmark: (next) => { benchmark = next; },
    onStamp: (stamp) => { benchmarkRunStamp = stamp; },
  });

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupDevTools();
    cleanupTheme();
    disposeVirtual();

    const browserPathname = initialRoute.href ?? realBasePath;
    const aggregation = aggregateColumnarStore(dataset.columnar, filter);
    const filteredIndices = buildFilteredSortedIndices(dataset.columnar, filter);

    rootEl.innerHTML = renderPnlExplorerHtml({
      totalRows: dataset.columnar.length, filter, chartMode, aggregation, deskPivot, benchmark,
      benchmarkRunStamp, networkProof, browserPathname, versionSha, activeRole, rolePerspectiveOpen,
      layout: displayCtrl.getLayout(), dogfood, tour,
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
        if (filter.region !== 'ALL' || filter.assetClass !== 'ALL' || filter.desk !== 'ALL') markTourStepComplete(tour, 'slice-region');
        render();
      },
      onChartModeChange: (next) => {
        chartMode = next;
        markTourStepComplete(tour, 'switch-chart');
        render();
      },
      onRerunBenchmark: (scrollIntoView, triggerId) => {
        markTourStepComplete(tour, 'run-benchmark');
        void benchmarkAction.run(triggerId, scrollIntoView);
      },
      onFocusRestore: (sel) => { pendingFocusSelector = sel; },
    });

    bindGuidedTourBar(rootEl, tour, render);
    bindRolePerspectiveTabs(rootEl, (nextRole) => {
      activeRole = nextRole;
      render();
    }, (sel) => { pendingFocusSelector = sel; }, (open) => { rolePerspectiveOpen = open; });
    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, FINANCE_GLOSSARY);
    bindPnlRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });

    cleanupDrawer = bindPnlMobileDrawer(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupDevTools = bindDemoDevToolsDock(rootEl, { appLabel: 'PnL Explorer', route: '/finance/' });
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  render();
  loadPnlLiveProof(rootEl, realBasePath, (proof) => { networkProof = proof; }, (sha) => { versionSha = sha; });
};
