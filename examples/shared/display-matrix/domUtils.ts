import type { parseLayoutQueryParams } from './displayMatrix.ts';
import type {
  ContainerDimensions,
  DisplayDeviceContext,
  DisplayLayoutMode,
  ResolvedDisplayLayout,
} from './types.ts';

/** Minimal structural DOM element contract required by bindContainerDisplayMatrix (satisfied by HTMLElement). */
export interface DisplayMatrixTargetElement {
  readonly clientWidth: number;
  readonly clientHeight: number;
  getBoundingClientRect(): { readonly width: number; readonly height: number };
  setAttribute(name: string, value: string): void;
  readonly style: { setProperty(property: string, value: string | null): void };
}

/** Structural ResizeObserver contract supporting dependency injection in unit tests. */
export interface DisplayMatrixResizeObserverLike {
  observe(target: DisplayMatrixTargetElement): void;
  disconnect(): void;
}

/** ResizeObserver entry slice read when container dimensions change. */
export interface DisplayMatrixResizeEntryLike {
  readonly contentRect: { readonly width: number; readonly height: number };
}

/** Configuration options for live container-aware Display Matrix binding. */
export interface DisplayMatrixBindOptions {
  readonly strictBinding?: boolean;
  readonly overrideMode?: DisplayLayoutMode | null;
  readonly overrideScale?: number | null;
  readonly querySearch?: string;
  readonly onChange?: (layout: ResolvedDisplayLayout) => void;
  readonly createObserver?: (
    callback: (entries: ReadonlyArray<DisplayMatrixResizeEntryLike>) => void,
  ) => DisplayMatrixResizeObserverLike;
}

/** Live controller returned by bindContainerDisplayMatrix for toggling strictBinding, DeviceContext, and overrides. */
export interface DisplayMatrixController {
  getLayout(): ResolvedDisplayLayout;
  getDeviceContext(): DisplayDeviceContext;
  setStrictBinding(enabled: boolean): ResolvedDisplayLayout;
  setOverrideMode(mode: DisplayLayoutMode | null): ResolvedDisplayLayout;
  setOverrideScale(scale01: number | null): ResolvedDisplayLayout;
  setDeviceContext(next: DisplayDeviceContext | null): ResolvedDisplayLayout;
  setSimulatedViewport(dims: ContainerDimensions | null): ResolvedDisplayLayout;
  sync(): ResolvedDisplayLayout;
  disconnect(): void;
}

/** Measures the container element's width and viewport height with safe DOM fallbacks. */
export function measureContainer(containerEl: DisplayMatrixTargetElement): ContainerDimensions {
  const rect = typeof containerEl.getBoundingClientRect === 'function' ? containerEl.getBoundingClientRect() : null;
  const winWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const winHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

  const width = rect && rect.width > 0 ? rect.width : containerEl.clientWidth > 0 ? containerEl.clientWidth : winWidth;
  const height = winHeight > 0 ? winHeight : rect && rect.height > 0 ? rect.height : containerEl.clientHeight;

  return { width, height };
}

/** Stamps Display Matrix `data-*` attributes and `--layout-*` CSS custom properties onto a target element. */
export function stampElementAttributes(el: DisplayMatrixTargetElement, layout: ResolvedDisplayLayout): void {
  el.setAttribute('data-layout-mode', layout.mode);
  el.setAttribute('data-nav-chrome', layout.navChrome);
  el.setAttribute('data-density', layout.density);
  el.setAttribute('data-hero-density', layout.heroDensity);
  el.setAttribute('data-layout-strict', String(layout.strictBinding));
  el.setAttribute('data-layout-override', String(layout.isOverridden));

  el.setAttribute('data-layout-scale', layout.scale01.toFixed(3));
  el.style.setProperty('--layout-grid-cols', String(layout.gridColumns));
  el.style.setProperty('--layout-min-hit-px', `${layout.minHitTargetPx}px`);
  el.style.setProperty('--layout-effective-width', `${layout.effectiveWidthPx}px`);
}

/** Resolves initial `strictBinding` state from explicit options or URL query overrides. */
export function resolveInitialStrictFlag(
  options: DisplayMatrixBindOptions,
  query: ReturnType<typeof parseLayoutQueryParams>,
): boolean {
  if (options.strictBinding !== undefined) return options.strictBinding;
  if (query.requestedAuto) return true;
  if (query.strictFlag !== null) return query.strictFlag;
  return query.mode === null && query.scale01 === null;
}

/** Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`) for safe string template rendering across SPAs. */
export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
