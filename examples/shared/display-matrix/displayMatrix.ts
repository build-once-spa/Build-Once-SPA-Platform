import {
  containerWidthToScale as uiChromeWidthToScale,
  parseLayoutQueryOverride,
  parseLayoutScaleQuery,
  resolveDisplayLayout as resolveUiChromeDisplayLayout,
  scaleToContainerWidth as uiChromeScaleToWidth,
  type DisplayLayoutMode as UiChromeLayoutMode,
} from '@openwebclient/ui-chrome/layout';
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

/** Maps a continuous [0..1] dogfooding scale value to a deterministic container width in pixels via `@openwebclient/ui-chrome`. */
export const scaleToContainerWidth = (
  scale01: number,
  minWidth: number = DISPLAY_SCALE_MIN_WIDTH,
  maxWidth: number = DISPLAY_SCALE_MAX_WIDTH,
): number => {
  return uiChromeScaleToWidth(scale01, { minWidth, maxWidth });
};

/** Projects a container width in pixels onto the normalized [0..1] dogfooding scale via `@openwebclient/ui-chrome`. */
export const containerWidthToScale = (
  width: number,
  minWidth: number = DISPLAY_SCALE_MIN_WIDTH,
  maxWidth: number = DISPLAY_SCALE_MAX_WIDTH,
): number => {
  return Math.round(uiChromeWidthToScale(width, { minWidth, maxWidth }) * 1000) / 1000;
};

/** Parses `?layout=<mode|auto>`, `?layoutScale=<0..1>`, and `?strictLayout=<true|false>` query parameters. */
export const parseLayoutQueryParams = (search: string): ParsedLayoutQuery => {
  if (!search) return {
    mode: null,
    scale01: null,
    strictFlag: null,
    requestedAuto: false,
  };

  const rawLayout = parseLayoutQueryOverride(search);
  const requestedAuto = rawLayout === 'auto';
  const mode = rawLayout && rawLayout !== 'auto' && isDisplayLayoutMode(rawLayout) ? rawLayout : null;
  const rawScale = parseLayoutScaleQuery(search);
  const scale01 = rawScale === null ? null : Math.round(rawScale * 1000) / 1000;

  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawStrict = params.get('strictLayout')?.trim().toLowerCase() ?? '';
  const strictFlag = rawStrict === 'false' ? false : rawStrict === 'true' ? true : null;

  return {
    mode,
    scale01,
    strictFlag,
    requestedAuto,
  };
};

const normalizeOptions = (
  overrideOrOptions?: DisplayLayoutMode | null | ResolveDisplayLayoutOptions,
): ResolveDisplayLayoutOptions => {
  if (overrideOrOptions === undefined || overrideOrOptions === null) return {};
  if (typeof overrideOrOptions === 'string') return { strictBinding: false, overrideMode: overrideOrOptions };
  return overrideOrOptions;
};

const normalizeDemoMode = (mode: UiChromeLayoutMode, width: number): DisplayLayoutMode => {
  if (mode === 'mobile-landscape') return width < 640 ? 'mobile-compact' : 'tablet-split';
  return mode;
};

/** Resolves the deterministic display layout for `(DeviceContext, ContainerDimensions)` via `@openwebclient/ui-chrome`. */
export const resolveDisplayLayout = (
  deviceContext: DisplayDeviceContext,
  dimensions: ContainerDimensions,
  overrideOrOptions?: DisplayLayoutMode | null | ResolveDisplayLayoutOptions,
): ResolvedDisplayLayout => {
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

  const resolved = resolveUiChromeDisplayLayout(
    deviceContext,
    { width: measuredWidth, height: measuredHeight },
    {
      strictBinding,
      ...(opts.overrideMode !== undefined ? { overrideMode: opts.overrideMode } : {}),
      ...(opts.overrideScale !== undefined ? { overrideScale: opts.overrideScale } : {}),
      ...(opts.querySearch !== undefined ? { querySearch: opts.querySearch } : {}),
    },
  );

  const mode = normalizeDemoMode(resolved.mode, resolved.containerWidth);
  const baseSpec = DISPLAY_LAYOUT_MATRIX[mode];
  const heroDensity: HeroDensity = measuredHeight > 0 && measuredHeight < 520 ? 'compact' : baseSpec.heroDensity;
  const overrideSource: LayoutOverrideSource =
    resolved.overrideSource === 'query' && opts.overrideMode == null && opts.overrideScale == null && !query.mode && query.scale01 !== null
      ? 'scale'
      : resolved.overrideSource;

  return {
    ...baseSpec,
    heroDensity,
    strictBinding: resolved.strictBinding,
    isOverridden: resolved.isOverridden,
    overrideSource,
    effectiveWidthPx: resolved.containerWidth,
    scale01: Math.round(resolved.scale01 * 1000) / 1000,
  };
};

/** Infers a declarative DisplayDeviceContext from pointer media capabilities without reading navigator.userAgent. */
export const detectDisplayDeviceContext = (): DisplayDeviceContext => {
  if (hasCoarsePointer()) {
    const width = typeof window !== 'undefined' ? window.innerWidth : 390;
    return { clientClass: width >= 640 ? 'tablet' : 'mobile', inputMode: 'touch' };
  }

  return { clientClass: 'desktop', inputMode: 'pointer' };
};
