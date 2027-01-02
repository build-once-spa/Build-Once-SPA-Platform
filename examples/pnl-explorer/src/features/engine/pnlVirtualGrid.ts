import type { ColumnarPnlStore } from '#pnl/shared/types';
import { ASSET_CLASS_LIST, REGION_LIST, formatTradingMinute } from './pnlDataset.ts';
import { DEFAULT_ASSET_CLASS_LABEL, DEFAULT_REGION_LABEL } from './pnlDefaults.ts';

/** Fixed row height (px) powering O(1) virtualized offset math across 50,000 rows. */
export const VIRTUAL_ROW_HEIGHT_PX = 34;

/** Extra rows rendered above and below the viewport to keep 60fps fling scrolling seamless. */
export const VIRTUAL_OVERSCAN_ROWS = 8;

/** Snapshot of mounted virtualized window geometry exposed for UI readout and E2E verification. */
export interface VirtualWindowStats {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly mountedCount: number;
  readonly totalCount: number;
}

const formatUsdSigned = (val: number): string => {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** Renders the visible slice of a 50,000-row dataset into the virtualized viewport without full-DOM bloat. */
export const paintVirtualGridSlice = (
  viewportEl: HTMLElement,
  spacerEl: HTMLElement,
  rowsLayerEl: HTMLElement,
  store: ColumnarPnlStore,
  indices: Int32Array,
  statusEl: HTMLElement | null,
): VirtualWindowStats => {
  const totalCount = indices.length;
  const totalHeight = Math.max(VIRTUAL_ROW_HEIGHT_PX, totalCount * VIRTUAL_ROW_HEIGHT_PX);
  spacerEl.style.height = `${totalHeight}px`;

  if (totalCount === 0) {
    rowsLayerEl.style.transform = 'translateY(0px)';
    rowsLayerEl.innerHTML = '<div class="vgrid-empty">No ticks match the active region, asset class, desk, or search filter.</div>';
    if (statusEl) statusEl.textContent = '0 matching rows · 0 DOM row nodes mounted';
    return {
      startIndex: 0,
      endIndex: 0,
      mountedCount: 0,
      totalCount: 0,
    };
  }

  const scrollTop = viewportEl.scrollTop;
  const viewHeight = viewportEl.clientHeight || 340;
  const firstVisible = Math.floor(scrollTop / VIRTUAL_ROW_HEIGHT_PX);
  const visibleRows = Math.ceil(viewHeight / VIRTUAL_ROW_HEIGHT_PX);
  const startIndex = Math.max(0, firstVisible - VIRTUAL_OVERSCAN_ROWS);
  const endIndex = Math.min(totalCount, firstVisible + visibleRows + VIRTUAL_OVERSCAN_ROWS);

  const chunks: string[] = [];
  const { tickId, regionCode, assetCode, deskCode, minuteSlot, notionalM, pnlUsd, forecastProb, realized, desks } = store;

  for (let pos = startIndex; pos < endIndex; pos += 1) {
    const idx = indices[pos] ?? 0;
    const pnl = pnlUsd[idx] ?? 0;
    const pnlClass = pnl >= 0 ? 'pnl-pos' : 'pnl-neg';
    const hit = (realized[idx] ?? 0) === 1;
    const deskName = desks[deskCode[idx] ?? 0]?.name ?? 'Desk';

    chunks.push(
      `<div class="vgrid-row" role="row" data-row-index="${pos}">` +
      `<span class="vcell mono">#${tickId[idx] ?? 0}</span>` +
      `<span class="vcell">${REGION_LIST[regionCode[idx] ?? 0] ?? DEFAULT_REGION_LABEL}</span>` +
      `<span class="vcell">${ASSET_CLASS_LIST[assetCode[idx] ?? 0] ?? DEFAULT_ASSET_CLASS_LABEL}</span>` +
      `<span class="vcell mono">${deskName}</span>` +
      `<span class="vcell mono">${formatTradingMinute(minuteSlot[idx] ?? 0)}</span>` +
      `<span class="vcell mono num">$${(notionalM[idx] ?? 0).toFixed(2)}M</span>` +
      `<span class="vcell mono num ${pnlClass}">${formatUsdSigned(pnl)}</span>` +
      `<span class="vcell mono num">${((forecastProb[idx] ?? 0) * 100).toFixed(1)}%</span>` +
      `<span class="vcell"><span class="hit-pill ${hit ? 'hit-yes' : 'hit-no'}">${hit ? 'HIT (1)' : 'MISS (0)'}</span></span>` +
      `</div>`,
    );
  }

  rowsLayerEl.style.transform = `translateY(${startIndex * VIRTUAL_ROW_HEIGHT_PX}px)`;
  rowsLayerEl.innerHTML = chunks.join('');

  const mountedCount = endIndex - startIndex;
  if (statusEl) {
    statusEl.textContent = `Showing rows ${(startIndex + 1).toLocaleString()}–${endIndex.toLocaleString()} of ${totalCount.toLocaleString()} (${mountedCount} DOM rows mounted)`;
  }

  return {
    startIndex,
    endIndex,
    mountedCount,
    totalCount,
  };
};

/** Binds 60fps rAF-throttled scroll rendering to the virtualized 50,000-row PnL grid viewport. */
export const bindVirtualGridScroll = (
  viewportEl: HTMLElement | null,
  spacerEl: HTMLElement | null,
  rowsLayerEl: HTMLElement | null,
  statusEl: HTMLElement | null,
  store: ColumnarPnlStore,
  getIndices: () => Int32Array,
): { repaint: () => VirtualWindowStats; dispose: () => void } => {
  if (!viewportEl || !spacerEl || !rowsLayerEl) {
    return {
      repaint: () => ({
        startIndex: 0,
        endIndex: 0,
        mountedCount: 0,
        totalCount: 0,
      }),
      dispose: () => { },
    };
  }

  let rafId = 0;
  const repaint = (): VirtualWindowStats =>
    paintVirtualGridSlice(viewportEl, spacerEl, rowsLayerEl, store, getIndices(), statusEl);

  const onScroll = (): void => {
    if (rafId) return;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        repaint();
      });
    } else {
      repaint();
    }
  };

  viewportEl.addEventListener('scroll', onScroll, { passive: true });
  repaint();

  return {
    repaint,
    dispose: () => {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      viewportEl.removeEventListener('scroll', onScroll);
    },
  };
};
