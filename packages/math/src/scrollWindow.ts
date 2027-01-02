import { clamp, snap } from './scalarBounds.ts';

/** Inputs describing a uniform-size virtualized scroll track and viewport window. */
export interface VirtualWindowInput {
  readonly totalItems?: number;
  readonly itemSize?: number;
  readonly viewportSize?: number;
  readonly scrollOffset?: number;
  readonly overscan?: number;
}

/** Bounded inclusive index range and pixel track offsets for a virtualized window. */
export interface VirtualWindowRange {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly visibleCount: number;
  readonly offsetPx: number;
  readonly totalSizePx: number;
}

/** Computes visible start/end indices and track pixel offsets with configurable overscan. */
export const computeVirtualWindowRange = ({
  totalItems = 0, itemSize = 212, viewportSize = 1080, scrollOffset = 0, overscan = 2,
}: VirtualWindowInput = {}): VirtualWindowRange => {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(totalItems) ? totalItems : 0));
  const safeItemSize = Math.max(1, Number.isFinite(itemSize) && itemSize > 0 ? itemSize : 212);
  const safeViewport = Math.max(safeItemSize, Number.isFinite(viewportSize) && viewportSize > 0 ? viewportSize : 1080);
  const safeScroll = Math.max(0, Number.isFinite(scrollOffset) ? scrollOffset : 0);
  const safeOverscan = Math.max(0, Math.floor(Number.isFinite(overscan) ? overscan : 0));

  if (safeTotal === 0) return {
    startIndex: 0,
    endIndex: -1,
    visibleCount: 0,
    offsetPx: 0,
    totalSizePx: 0,
  };

  const firstVisible = Math.floor(safeScroll / safeItemSize);
  const startIndex = Math.max(0, firstVisible - safeOverscan);
  const endIndex = Math.min(safeTotal - 1, firstVisible + Math.ceil(safeViewport / safeItemSize) + safeOverscan);
  return {
    startIndex, endIndex, visibleCount: endIndex - startIndex + 1,
    offsetPx: startIndex * safeItemSize, totalSizePx: safeTotal * safeItemSize,
  };
};

/** Snaps `scrollOffset` to the nearest `itemSize` boundary clamped within `[0, maxOffset]`. */
export const computeScrollSnapOffset = (scrollOffset: number, itemSize: number, maxOffset = Infinity): number => {
  const bound = Number.isFinite(maxOffset) ? Math.max(0, maxOffset) : Infinity;
  const clamped = clamp(scrollOffset, 0, bound);
  if (!Number.isFinite(itemSize) || itemSize <= 0) return clamped;
  return clamp(snap(clamped, itemSize, 0), 0, bound);
};
