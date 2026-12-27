import { hasCoarsePointer } from '../platform/index.ts';
import {
  DISPLAY_LAYOUT_MATRIX,
  DISPLAY_SCALE_MAX_WIDTH,
  DISPLAY_SCALE_MIN_WIDTH,
  isDisplayLayoutMode,
} from './matrixSpec.ts';
import type {
  ContainerDimensions,
  DisplayDeviceContext,
  DisplayLayoutMode,
  HeroDensity,
  LayoutOverrideSource,
  ParsedLayoutQuery,
  ResolveDisplayLayoutOptions,
  ResolvedDisplayLayout,
} from './types.ts';

/** Maps a continuous [0..1] dogfooding scale value to a deterministic container width in pixels. */
export function scaleToContainerWidth(
  scale01: number,
  minWidth: number = DISPLAY_SCALE_MIN_WIDTH,
  maxWidth: number = DISPLAY_SCALE_MAX_WIDTH,
): number {
  if (!Number.isFinite(scale01)) return minWidth;

  const clamped = Math.min(1, Math.max(0, scale01));
  return Math.round(minWidth + clamped * (maxWidth - minWidth));
}

/** Projects a container width in pixels onto the normalized [0..1] dogfooding scale. */
export function containerWidthToScale(
  width: number,
  minWidth: number = DISPLAY_SCALE_MIN_WIDTH,
  maxWidth: number = DISPLAY_SCALE_MAX_WIDTH,
): number {
  if (!Number.isFinite(width) || maxWidth <= minWidth) return 0;

  const normalized = (width - minWidth) / (maxWidth - minWidth);
  return Math.round(Math.min(1, Math.max(0, normalized)) * 1000) / 1000;
}

/** Parses `?layout=<mode|auto>`, `?layoutScale=<0..1>`, and `?strictLayout=<true|false>` query parameters. */
export function parseLayoutQueryParams(search: string): ParsedLayoutQuery {
  if (!search) return { mode: null, scale01: null, strictFlag: null, requestedAuto: false };

  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawLayout = params.get('layout')?.trim() ?? '';
  const rawScale = params.get('layoutScale')?.trim() ?? '';
  const rawStrict = params.get('strictLayout')?.trim().toLowerCase() ?? '';

  const requestedAuto = rawLayout === 'auto';
  const mode = rawLayout && !requestedAuto && isDisplayLayoutMode(rawLayout) ? rawLayout : null;
  const parsedScale = rawScale === '' ? Number.NaN : Number(rawScale);
  const scale01 = Number.isFinite(parsedScale) ? Math.min(1, Math.max(0, parsedScale)) : null;
  const strictFlag = rawStrict === 'false' ? false : rawStrict === 'true' ? true : null;

  return { mode, scale01, strictFlag, requestedAuto };
}

function selectAutoMode(deviceContext: DisplayDeviceContext, width: number): DisplayLayoutMode {
  const isTenFoot =
    deviceContext.clientClass === 'tv' || deviceContext.clientClass === 'console' || deviceContext.inputMode === 'dpad';

  if (isTenFoot) return width >= 1280 ? 'tv-10ft' : 'tv-compact';
  if (width < 640) return 'mobile-compact';
  if (width < 1024) return 'tablet-split';
  if (width < 1440) return 'desktop-standard';
  return 'desktop-wide';
}

function normalizeOptions(
  overrideOrOptions?: DisplayLayoutMode | null | ResolveDisplayLayoutOptions,
): ResolveDisplayLayoutOptions {
  if (overrideOrOptions === undefined || overrideOrOptions === null) return {};
  if (typeof overrideOrOptions === 'string') return { strictBinding: false, overrideMode: overrideOrOptions };
  return overrideOrOptions;
}

/** Resolves the deterministic display layout for `(DeviceContext, ContainerDimensions)` with toggleable strictBinding override support. */
export function resolveDisplayLayout(
  deviceContext: DisplayDeviceContext,
  dimensions: ContainerDimensions,
  overrideOrOptions?: DisplayLayoutMode | null | ResolveDisplayLayoutOptions,
): ResolvedDisplayLayout {
  const opts = normalizeOptions(overrideOrOptions);
  const query = parseLayoutQueryParams(opts.querySearch ?? '');
  const measuredWidth = Number.isFinite(dimensions.width) && dimensions.width > 0 ? dimensions.width : 1280;
  const measuredHeight = Number.isFinite(dimensions.height) ? dimensions.height : 0;

  const hasQueryUnlock = !query.requestedAuto && (query.mode !== null || query.scale01 !== null);
  const strictBinding =
    opts.strictBinding !== undefined
      ? opts.strictBinding
      : query.requestedAuto
        ? true
        : query.strictFlag !== null
          ? query.strictFlag
          : !hasQueryUnlock;

  let mode: DisplayLayoutMode = selectAutoMode(deviceContext, measuredWidth);
  let overrideSource: LayoutOverrideSource = 'none';
  let effectiveWidthPx = Math.round(measuredWidth);
  let scale01 = containerWidthToScale(measuredWidth);

  if (!strictBinding) {
    if (opts.overrideMode && isDisplayLayoutMode(opts.overrideMode)) {
      mode = opts.overrideMode;
      overrideSource = 'api';
    } else if (typeof opts.overrideScale === 'number' && Number.isFinite(opts.overrideScale)) {
      scale01 = Math.round(Math.min(1, Math.max(0, opts.overrideScale)) * 1000) / 1000;
      effectiveWidthPx = scaleToContainerWidth(scale01);
      mode = selectAutoMode(deviceContext, effectiveWidthPx);
      overrideSource = 'scale';
    } else if (query.mode) {
      mode = query.mode;
      overrideSource = 'query';
    } else if (query.scale01 !== null) {
      scale01 = Math.round(query.scale01 * 1000) / 1000;
      effectiveWidthPx = scaleToContainerWidth(scale01);
      mode = selectAutoMode(deviceContext, effectiveWidthPx);
      overrideSource = 'scale';
    }
  }

  const baseSpec = DISPLAY_LAYOUT_MATRIX[mode];
  const heroDensity: HeroDensity = measuredHeight > 0 && measuredHeight < 520 ? 'compact' : baseSpec.heroDensity;

  return {
    ...baseSpec,
    heroDensity,
    strictBinding,
    isOverridden: overrideSource !== 'none',
    overrideSource,
    effectiveWidthPx,
    scale01,
  };
}

/** Infers a declarative DisplayDeviceContext from pointer media capabilities without reading navigator.userAgent. */
export function detectDisplayDeviceContext(): DisplayDeviceContext {
  if (hasCoarsePointer()) {
    const width = typeof window !== 'undefined' ? window.innerWidth : 390;
    return { clientClass: width >= 640 ? 'tablet' : 'mobile', inputMode: 'touch' };
  }

  return { clientClass: 'desktop', inputMode: 'pointer' };
}
