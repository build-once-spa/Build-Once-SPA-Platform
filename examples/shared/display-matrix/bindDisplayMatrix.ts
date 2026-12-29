import { parseLayoutQueryParams, resolveDisplayLayout } from './displayMatrix.ts';
import {
  measureContainer,
  resolveInitialStrictFlag,
  stampElementAttributes,
  type DisplayMatrixBindOptions,
  type DisplayMatrixController,
  type DisplayMatrixResizeEntryLike,
  type DisplayMatrixTargetElement,
} from './domUtils.ts';
import type {
  ContainerDimensions,
  DisplayDeviceContext,
  DisplayLayoutMode,
  ResolvedDisplayLayout,
} from './types.ts';

/** Observes container dimensions with ResizeObserver (and window resize fallback) and stamps live Display Matrix attributes. */
export const bindContainerDisplayMatrix = (
  containerEl: DisplayMatrixTargetElement,
  deviceContext: DisplayDeviceContext,
  options: DisplayMatrixBindOptions = {},
): DisplayMatrixController => {
  const querySearch = options.querySearch ?? (typeof location !== 'undefined' ? location.search : '');
  const query = parseLayoutQueryParams(querySearch);

  let activeDeviceContext: DisplayDeviceContext = deviceContext;
  let simulatedViewport: ContainerDimensions | null = null;
  let overrideMode: DisplayLayoutMode | null = options.overrideMode ?? null;
  let overrideScale: number | null = options.overrideScale ?? null;
  let strictBinding = resolveInitialStrictFlag(options, query);

  let currentLayout: ResolvedDisplayLayout = resolveDisplayLayout(activeDeviceContext, measureContainer(containerEl), {
    strictBinding,
    overrideMode,
    overrideScale,
    querySearch,
  });

  const apply = (dims?: ContainerDimensions): ResolvedDisplayLayout => {
    const effectiveDims = !strictBinding && simulatedViewport ? simulatedViewport : (dims ?? measureContainer(containerEl));
    const effectiveDevice = strictBinding ? deviceContext : activeDeviceContext;
    const resolved = resolveDisplayLayout(effectiveDevice, effectiveDims, {
      strictBinding,
      overrideMode,
      overrideScale,
      querySearch,
    });

    const isSimOverride = !strictBinding && (simulatedViewport !== null || effectiveDevice !== deviceContext);
    const finalLayout: ResolvedDisplayLayout = isSimOverride && !resolved.isOverridden
      ? { ...resolved, isOverridden: true, overrideSource: 'api' }
      : resolved;

    currentLayout = finalLayout;
    stampElementAttributes(containerEl, finalLayout);

    if (typeof document !== 'undefined' && document.documentElement && document.documentElement !== containerEl) {
      stampElementAttributes(document.documentElement, finalLayout);
    }

    options.onChange?.(finalLayout);
    return finalLayout;
  };

  let disconnectObserver: (() => void) | null = null;
  const handleEntries = (entries: ReadonlyArray<DisplayMatrixResizeEntryLike>): void => {
    const entry = entries[0];
    const boxWidth = entry?.contentRect.width ?? 0;
    const winHeight = typeof window !== 'undefined' ? window.innerHeight : (entry?.contentRect.height ?? 0);
    apply(boxWidth > 0 ? { width: boxWidth, height: winHeight } : undefined);
  };

  if (options.createObserver) {
    const customObserver = options.createObserver(handleEntries);
    customObserver.observe(containerEl);
    disconnectObserver = () => customObserver.disconnect();
  } else if (typeof ResizeObserver === 'function' && typeof Element !== 'undefined' && containerEl instanceof Element) {
    const nativeObserver = new ResizeObserver(handleEntries);
    nativeObserver.observe(containerEl);
    disconnectObserver = () => nativeObserver.disconnect();
  }

  const onWindowResize = (): void => {
    apply();
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', onWindowResize, { passive: true });
  }

  apply();

  return {
    getLayout: () => currentLayout,
    getDeviceContext: () => (strictBinding ? deviceContext : activeDeviceContext),
    setStrictBinding: (enabled: boolean) => {
      strictBinding = enabled;
      if (enabled) {
        activeDeviceContext = deviceContext;
        simulatedViewport = null;
      }
      return apply();
    },
    setOverrideMode: (mode: DisplayLayoutMode | null) => {
      overrideMode = mode;
      return apply();
    },
    setOverrideScale: (scale01: number | null) => {
      overrideScale = scale01;
      if (scale01 !== null) simulatedViewport = null;
      return apply();
    },
    setDeviceContext: (next: DisplayDeviceContext | null) => {
      activeDeviceContext = next ?? deviceContext;
      return apply();
    },
    setSimulatedViewport: (dims: ContainerDimensions | null) => {
      simulatedViewport = dims;
      if (dims !== null) {
        overrideMode = null;
        overrideScale = null;
      }
      return apply();
    },
    sync: () => apply(),
    disconnect: () => {
      disconnectObserver?.();
      disconnectObserver = null;
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('resize', onWindowResize);
      }
    },
  };
};
