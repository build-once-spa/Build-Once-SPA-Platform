import type { DisplayLayoutMode, DisplayLayoutSpec } from './types.ts';

/** Minimum container width (px) corresponding to continuous dogfooding scale 0.0. */
export const DISPLAY_SCALE_MIN_WIDTH = 320;

/** Maximum container width (px) corresponding to continuous dogfooding scale 1.0. */
export const DISPLAY_SCALE_MAX_WIDTH = 1920;

/** Pure deterministic lookup table mapping each DisplayLayoutMode to its structural layout contract. */
export const DISPLAY_LAYOUT_MATRIX: Readonly<Record<DisplayLayoutMode, DisplayLayoutSpec>> = Object.freeze({
  'tv-10ft': Object.freeze({
    mode: 'tv-10ft',
    navChrome: 'collapsed-rail',
    gridColumns: 4,
    density: 'spacious',
    heroDensity: 'standard',
    minHitTargetPx: 48,
  }),
  'tv-compact': Object.freeze({
    mode: 'tv-compact',
    navChrome: 'collapsed-rail',
    gridColumns: 3,
    density: 'comfortable',
    heroDensity: 'standard',
    minHitTargetPx: 48,
  }),
  'mobile-compact': Object.freeze({
    mode: 'mobile-compact',
    navChrome: 'bottom-bar',
    gridColumns: 1,
    density: 'compact',
    heroDensity: 'compact',
    minHitTargetPx: 44,
  }),
  'tablet-split': Object.freeze({
    mode: 'tablet-split',
    navChrome: 'top-bar-drawer',
    gridColumns: 2,
    density: 'comfortable',
    heroDensity: 'standard',
    minHitTargetPx: 44,
  }),
  'desktop-standard': Object.freeze({
    mode: 'desktop-standard',
    navChrome: 'top-bar',
    gridColumns: 3,
    density: 'comfortable',
    heroDensity: 'standard',
    minHitTargetPx: 40,
  }),
  'desktop-wide': Object.freeze({
    mode: 'desktop-wide',
    navChrome: 'top-bar',
    gridColumns: 4,
    density: 'spacious',
    heroDensity: 'standard',
    minHitTargetPx: 40,
  }),
});

/** Type guard verifying whether an arbitrary string is a valid DisplayLayoutMode. */
export function isDisplayLayoutMode(value: string): value is DisplayLayoutMode {
  return Object.prototype.hasOwnProperty.call(DISPLAY_LAYOUT_MATRIX, value);
}
