import {
  DEFAULT_SCALE_RANGE,
  DISPLAY_LAYOUT_MATRIX as UI_CHROME_DISPLAY_LAYOUT_MATRIX,
} from '@openwebclient/ui-chrome/layout';
import type { DisplayLayoutMode, DisplayLayoutSpec } from './types.ts';

/** Minimum container width (px) corresponding to continuous dogfooding scale 0.0. */
export const DISPLAY_SCALE_MIN_WIDTH = DEFAULT_SCALE_RANGE.minWidth;

/** Maximum container width (px) corresponding to continuous dogfooding scale 1.0. */
export const DISPLAY_SCALE_MAX_WIDTH = DEFAULT_SCALE_RANGE.maxWidth;

const toDemoLayoutSpec = (mode: DisplayLayoutMode): DisplayLayoutSpec => {
  const preset = UI_CHROME_DISPLAY_LAYOUT_MATRIX[mode];
  return Object.freeze({
    mode,
    navChrome: preset.navChrome,
    gridColumns: preset.gridColumns,
    density: preset.density,
    heroDensity: preset.heroDensity === 'cinema' ? 'standard' : preset.heroDensity,
    minHitTargetPx: preset.minHitTargetPx,
  });
};

/** Pure deterministic lookup table mapping each DisplayLayoutMode to its structural layout contract. */
export const DISPLAY_LAYOUT_MATRIX: Readonly<Record<DisplayLayoutMode, DisplayLayoutSpec>> = Object.freeze({
  'tv-10ft': toDemoLayoutSpec('tv-10ft'),
  'tv-compact': toDemoLayoutSpec('tv-compact'),
  'mobile-compact': toDemoLayoutSpec('mobile-compact'),
  'tablet-split': toDemoLayoutSpec('tablet-split'),
  'desktop-standard': toDemoLayoutSpec('desktop-standard'),
  'desktop-wide': toDemoLayoutSpec('desktop-wide'),
});

/** Type guard verifying whether an arbitrary string is a valid DisplayLayoutMode. */
export const isDisplayLayoutMode = (value: string): value is DisplayLayoutMode => {
  return Object.prototype.hasOwnProperty.call(DISPLAY_LAYOUT_MATRIX, value);
};
