export type BasePathPattern = string | RegExp;

/** Minimal DOM `<meta>` element contract read when resolving injected base-path overrides. */
export interface MetaElementLike {
  getAttribute(name: string): string | null;
}

/** Minimal `document` surface required to query `<meta>` base-path tags in browser or SSR mocks. */
export interface DocumentLike {
  querySelector(selector: string): MetaElementLike | null;
}

/** Structural subset of `globalThis`/`window` inspected for runtime base-path resolution. */
export interface GlobalRuntimeLike {
  __BUILD_ONCE_BASE_PATH__?: string;
  __webpack_public_path__?: string;
  location?: {
    protocol?: string;
    pathname?: string;
    origin?: string;
  };
  document?: DocumentLike;
}

/** Precedence and environment inputs controlling runtime subpath base-path resolution. */
export interface ResolveBasePathOptions {
  /** Explicit override; highest precedence (useful for SSR or tests). */
  override?: string;
  /** Protocol to inspect (e.g. `https:` or `file:`); defaults to `location.protocol`. */
  protocol?: string;
  /** Pathname to inspect; defaults to `location.pathname`. */
  pathname?: string;
  /**
   * Ordered list of mount prefixes or regex patterns that define valid subpath mounts.
   * Defaults to `DEFAULT_MOUNT_PATTERNS` (`/previews/<id>` and `/releases/<tag>`).
   */
  mountPatterns?: readonly BasePathPattern[];
  /** Fallback base path when no override or mount pattern matches. Defaults to `'/'`. */
  defaultBasePath?: string;
  /** HTML `<meta name="...">` tag name checked for runtime base-path injection. */
  metaTagName?: string;
  /** Optional global object override (defaults to safe global lookup). */
  runtimeGlobal?: GlobalRuntimeLike;
}

/** Resolution options extended with a precomputed `basePath` for Webpack public-path binding. */
export interface WebpackPublicPathOptions extends ResolveBasePathOptions {
  /** Optional explicit base path (skips `resolveBasePath` when provided). */
  basePath?: string;
}

/** Resolution options for prefixing local static asset paths under the active mount prefix. */
export interface StaticAssetOptions extends ResolveBasePathOptions {
  /** Optional pre-resolved base path to avoid re-resolving on each call. */
  basePath?: string;
}

/** Asset resolution options extended with an optional `origin` for full-page redirect URLs. */
export interface AppRedirectOptions extends StaticAssetOptions {
  /** Optional origin (e.g. `https://app.example.com`) to produce an absolute URL. */
  origin?: string;
}

/** Immutable snapshot of all derived runtime URLs (`basePath`, `publicPath`, `routerBasename`). */
export interface RuntimeBasePathSnapshot {
  /** Normalized base path without trailing slash (or `'/'` for root mount). */
  basePath: string;
  /** Trailing-slash public path required by Webpack (`'/'`, `'/previews/pr-142/'`, or `'./'` on packaged TV apps). */
  publicPath: string;
  /** Router basename string (`''` for root mount or `'/previews/pr-142'` for subpath mount). */
  routerBasename: string;
  /** True when executing inside a local packaged app container (`file:`, `app:`, `widget:`, etc.). */
  isPackagedApp: boolean;
}

/** Options controlling zero-flash delayed boot shell rendering and CSS reveal threshold. */
export interface ZeroFlashBootShellOptions {
  /** Human-readable application label shown only if boot exceeds `delayMs`. */
  label: string;
  /** Milliseconds to hold `opacity: 0` before revealing the shell (clamped to `[0, 10000]`, defaults to `180`). */
  delayMs?: number;
  /** Optional CSS accent color (`#hex`, `rgb(...)`, `hsl(...)`, or `var(--...)`) for the boot indicator. */
  accentColor?: string;
}

/** Supported build-time HTML app-shell injection strategies. */
export type AppShellMode = 'prerender' | 'delayed' | 'canvas-only';

/** Configuration for bundler-agnostic build-time app-shell and pre-paint HTML transformation. */
export interface AppShellTransformOptions {
  /** Shell strategy: `'prerender'` (0ms FCP HTML), `'delayed'` (180ms zero-flash shell), or `'canvas-only'` (theme pre-paint only). */
  mode: AppShellMode;
  /** CSS id selector for the mount root element (defaults to `'#app'`). */
  rootSelector?: string;
  /** Application label rendered inside the delayed boot shell (defaults to `'Application'`). */
  label?: string;
  /** Delay in milliseconds before revealing `[data-boot-shell]` in `'delayed'` mode (defaults to `180`). */
  delayMs?: number;
  /** Optional accent color for the delayed boot indicator dot. */
  accentColor?: string;
  /** Pre-rendered HTML fragment injected into the mount root when `mode === 'prerender'`. */
  prerenderHtml?: string;
  /** Optional critical CSS rules appended to the injected `<style>` tag. */
  criticalCss?: string;
  /** ID attribute assigned to the injected `<style>` tag (defaults to `'build-once-app-shell-css'`). */
  styleId?: string;
  /** Module script hrefs emitted as `<link rel="modulepreload">` tags inside `<head>`. */
  modulePreloads?: readonly string[];
  /** Optional `localStorage` key for synchronous pre-paint `data-theme` hydration. */
  themeStorageKey?: string;
}

/** Lifecycle phases for `createBootShellTimerController`. */
export type BootShellPhase = 'idle' | 'pending' | 'visible' | 'dismissed';

/** Injectable timer functions compatible with native `setTimeout`/`clearTimeout` and `node:test` mock timers. */
export interface BootShellTimerAdapter {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** Configuration for `createBootShellTimerController`. */
export interface BootShellTimerControllerOptions {
  /** Milliseconds to wait before revealing the boot indicator (clamped to `[0, 10000]`, defaults to `180`). */
  delayMs?: number;
  /** Invoked exactly once when `delayMs` elapses without prior dismissal. */
  onReveal?: () => void;
  /** Invoked once when `dismiss()` transitions the controller out of `'idle' | 'pending' | 'visible'`. */
  onDismiss?: (info: { readonly wasRevealed: boolean }) => void;
  /** Optional custom timer adapter; defaults to `globalThis.setTimeout`/`clearTimeout`. */
  timers?: BootShellTimerAdapter;
}

/** Immutable snapshot of the boot shell timer state. */
export interface BootShellTimerSnapshot {
  readonly phase: BootShellPhase;
  readonly delayMs: number;
  readonly revealed: boolean;
  readonly dismissed: boolean;
}

/** Deterministic timer controller governing delayed boot-shell reveal and early hydration dismissal. */
export interface BootShellTimerController {
  start(): BootShellTimerSnapshot;
  dismiss(): BootShellTimerSnapshot;
  getSnapshot(): BootShellTimerSnapshot;
}
