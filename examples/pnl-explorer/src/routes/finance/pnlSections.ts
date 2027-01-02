import { escapeHtml } from '#shared';
import { resolvePnlExplorerLabel } from './pnlCopy.ts';
import type {
  ChartViewMode,
  HierarchyDeskSummary,
  PnlAggregationResult,
  PnlFilterState,
  PnlSortKey,
} from '#pnl/shared/types';

/** Escapes dynamic text safely before injecting into HTML templates. */
export const escapePnlHtml = escapeHtml;

/** Formats signed USD amounts with tabular-nums precision. */
export const formatUsd = (val: number): string => {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const GRID_COLUMNS: ReadonlyArray<{ readonly key: PnlSortKey; readonly label: string }> = [
  { key: 'tickId', label: resolvePnlExplorerLabel('pnl.colTick') },
  { key: 'region', label: resolvePnlExplorerLabel('pnl.colRegion') },
  { key: 'assetClass', label: resolvePnlExplorerLabel('pnl.colAsset') },
  { key: 'desk', label: resolvePnlExplorerLabel('pnl.colDesk') },
  { key: 'minuteSlot', label: resolvePnlExplorerLabel('pnl.colTime') },
  { key: 'notionalM', label: resolvePnlExplorerLabel('pnl.colNotional') },
  { key: 'pnlUsd', label: resolvePnlExplorerLabel('pnl.colPnl') },
  { key: 'forecastProb', label: resolvePnlExplorerLabel('pnl.colPredP') },
  { key: 'realized', label: resolvePnlExplorerLabel('pnl.colOutcome') },
];

/** Renders the Desk-level hierarchy cards filtered by active Region & Asset Class. */
export const renderDeskPivotCards = (
  desks: ReadonlyArray<HierarchyDeskSummary>,
  filter: PnlFilterState,
): string => {
  const visible = desks.filter(
    (d) =>
      (filter.region === 'ALL' || d.desk.region === filter.region) &&
      (filter.assetClass === 'ALL' || d.desk.assetClass === filter.assetClass),
  );

  return `
    <div class="pivot-grid" aria-label="${resolvePnlExplorerLabel('pnl.deskRollupAria')}">
      ${visible.map((item) => {
        const selected = filter.desk === item.desk.name;
        const pnlCls = item.pnlUsd >= 0 ? 'pnl-pos' : 'pnl-neg';
        return `
          <button type="button" class="pivot-card ${selected ? 'selected' : ''}" data-desk-pick="${escapePnlHtml(item.desk.name)}">
            <div class="pivot-card-head">
              <span>${escapePnlHtml(item.desk.name)}</span>
              <span class="${pnlCls}">${formatUsd(item.pnlUsd)}</span>
            </div>
            <div class="pivot-card-meta">${escapePnlHtml(item.desk.region)} · ${escapePnlHtml(item.desk.assetClass)} · ${item.count.toLocaleString()} ticks · Brier ${item.brierScore.toFixed(3)}</div>
          </button>`;
      }).join('')}
    </div>`;
};

/** Renders the sticky sortable header + empty virtualized scroll container hydrated by pnlVirtualGrid.ts. */
export const renderVirtualGridShell = (filter: PnlFilterState): string => {
  return `
    <div class="vgrid-shell" role="grid" aria-label="${resolvePnlExplorerLabel('pnl.gridAria')}">
      <div class="vgrid-inner">
        <div class="vgrid-head" role="row">
          ${GRID_COLUMNS.map((col) => {
            const active = filter.sortKey === col.key;
            const arrow = active ? (filter.sortDir === 'asc' ? ' ↑' : ' ↓') : '';
            return `<button type="button" class="vgrid-sort-btn ${active ? 'active-sort' : ''}" data-sort-key="${col.key}">${col.label}${arrow}</button>`;
          }).join('')}
        </div>
        <div id="vgrid-viewport" class="vgrid-viewport" tabindex="0" aria-label="${resolvePnlExplorerLabel('pnl.gridViewportAria')}">
          <div id="vgrid-spacer" class="vgrid-spacer">
            <div id="vgrid-rows" class="vgrid-rows-layer"></div>
          </div>
        </div>
      </div>
    </div>`;
};

/** Renders the Synchronized Intraday Cumulative PnL & Probabilistic Forecast Calibration section. */
export const renderChartsSection = (agg: PnlAggregationResult, chartMode: ChartViewMode): string => {
  const showPnl = chartMode === 'split' || chartMode === 'pnl';
  const showCal = chartMode === 'split' || chartMode === 'calibration';

  return `
    <section class="panel" id="pnl-charts" aria-label="${resolvePnlExplorerLabel('pnl.chartsSectionAria')}">
      <div class="subhead-row">
        <h2>${resolvePnlExplorerLabel('pnl.chartsSectionHeading')}</h2>
        <div class="btn-row" role="tablist" aria-label="${resolvePnlExplorerLabel('pnl.chartViewTablistAria')}">
          <button type="button" role="tab" tabindex="${chartMode === 'split' ? '0' : '-1'}" aria-selected="${chartMode === 'split'}" class="${chartMode === 'split' ? 'active' : ''}" data-chart-mode="split">${resolvePnlExplorerLabel('pnl.chartTabSplit')}</button>
          <button type="button" role="tab" tabindex="${chartMode === 'pnl' ? '0' : '-1'}" aria-selected="${chartMode === 'pnl'}" class="${chartMode === 'pnl' ? 'active' : ''}" data-chart-mode="pnl">${resolvePnlExplorerLabel('pnl.chartTabPnl')}</button>
          <button type="button" role="tab" tabindex="${chartMode === 'calibration' ? '0' : '-1'}" aria-selected="${chartMode === 'calibration'}" class="${chartMode === 'calibration' ? 'active' : ''}" data-chart-mode="calibration">${resolvePnlExplorerLabel('pnl.chartTabCalibration')}</button>
        </div>
      </div>
      <div class="kv-grid">
        <div class="kv-box"><span class="kv-label">Filtered Total PnL</span><span class="kv-val ${agg.totalPnlUsd >= 0 ? 'pnl-pos' : 'pnl-neg'}">${formatUsd(agg.totalPnlUsd)}</span></div>
        <div class="kv-box"><span class="kv-label">Brier Score (Lower = Better)</span><span class="kv-val">${agg.brierScore.toFixed(4)}</span></div>
        <div class="kv-box"><span class="kv-label">Binary Log-Loss</span><span class="kv-val">${agg.logLoss.toFixed(4)}</span></div>
        <div class="kv-box"><span class="kv-label">Expected Calibration Error (ECE)</span><span class="kv-val">${(agg.expectedCalibrationError * 100).toFixed(2)}%</span></div>
      </div>
      <div class="pnl-chart-grid ${chartMode !== 'split' ? 'single' : ''}">
        ${showPnl ? `
          <div class="chart-card">
            <div class="subhead-row"><strong>Intraday Cumulative Multi-Region PnL (08:00–16:00)</strong><span class="http-pill">${agg.matchedRows.toLocaleString()} ticks</span></div>
            <div class="chart-caption">X: 24 × 20-minute buckets (08:00→16:00) · Y: cumulative PnL (USD)</div>
            <canvas id="canvas-intraday-pnl" class="chart-canvas" aria-label="${resolvePnlExplorerLabel('pnl.intradayChartAria')}"></canvas>
            <div class="chart-legend">
              <span><span class="legend-dot" style="background:#f8fafc"></span>Total</span>
              <span><span class="legend-dot" style="background:#10b981"></span>Americas</span>
              <span><span class="legend-dot" style="background:#38bdf8"></span>EMEA</span>
              <span><span class="legend-dot" style="background:#f59e0b"></span>APAC</span>
            </div>
          </div>` : ''}
        ${showCal ? `
          <div class="chart-card">
            <div class="subhead-row"><strong>Probabilistic Forecast Calibration (10 Deciles)</strong><span class="http-pill">vs. y = x Ideal</span></div>
            <div class="chart-caption">X: mean predicted probability (0–100%) · Y: realized frequency (0–100%) · 10% bins (0–10% … 90–100%)</div>
            <canvas id="canvas-calibration" class="chart-canvas" aria-label="${resolvePnlExplorerLabel('pnl.calibrationChartAria')}"></canvas>
            <div class="chart-legend">
              <span><span class="legend-dot" style="background:#10b981"></span>Observed Decile Rate</span>
              <span><span class="legend-dot" style="background:#94a3b8"></span>Perfect Calibration Diagonal</span>
            </div>
          </div>` : ''}
      </div>
    </section>`;
};
