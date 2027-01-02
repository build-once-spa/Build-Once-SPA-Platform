import type { DocumentLike, ResolveBasePathOptions } from '@build-once-spa/runtime-base-path';
import type { HISTORY_MODE } from './constants.ts';

/** Effective navigation strategy used to read and write browser routes. */
export type HistoryMode = (typeof HISTORY_MODE)[keyof typeof HISTORY_MODE];
/** Configured history strategy; `'auto'` selects hash mode on packaged runtimes. */
export type HistoryModeOption = 'auto' | HistoryMode;
/** Idempotent cleanup callback returned by subscriptions and router start. */
export type Unsubscribe = () => void;
/** Query value accepted by shared query serialization and replacement helpers. */
export type QueryValue = string | number | boolean | null | undefined;
/** Key/value map of query updates; `null` and `undefined` remove the key. */
export type QueryUpdates = Readonly<Record<string, QueryValue>>;
/** Minimal browser location surface inspected and updated by the shared router. */
export interface RouterLocationLike {
  pathname?: string;
  search?: string;
  hash?: string;
  protocol?: string;
  href?: string;
  origin?: string;
  replace?(url: string): void;
  assign?(url: string): void;
}
/** Minimal browser history surface used for push/replace navigation and query sync. */
export interface RouterHistoryLike {
  state?: unknown;
  pushState?(data: unknown, unused: string, url?: string | URL | null): void;
  replaceState?(data: unknown, unused: string, url?: string | URL | null): void;
}
/** Minimal event target surface for popstate/hashchange subscriptions. */
export interface RouterWindowLike {
  location?: RouterLocationLike;
  history?: RouterHistoryLike;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}
/** Injectable runtime global combining base-path metadata, DOM hooks, and window navigation. */
export interface RouterRuntimeGlobalLike extends RouterWindowLike {
  __BUILD_ONCE_BASE_PATH__?: string;
  __webpack_public_path__?: string;
  document?: DocumentLike;
}
/** Structural event-bus contract compatible with `@openwebclient/core` EventBus without importing it. */
export interface RouterEventBusLike {
  emit(type: string, detail: unknown): unknown;
}
/** Declarative route entry pairing a URL pattern with optional view and metadata. */
export interface RouteDefinition<TView extends string = string> {
  readonly path: string;
  readonly view?: TView;
  readonly title?: string;
  readonly requiresAuth?: boolean;
  readonly [key: string]: unknown;
}
/** Active navigation snapshot with normalized path, decoded params, query map, and matched route. */
export interface RouteState<TView extends string = string> {
  readonly path: string;
  readonly params: Record<string, string>;
  readonly query: Record<string, string>;
  readonly matched: RouteDefinition<TView> | null;
  readonly href?: string;
}
/** Result of matching one application path against the configured route table. */
export interface RouteMatchResult<TView extends string = string> {
  readonly matched: RouteDefinition<TView> | null;
  readonly params: Record<string, string>;
}
/** Base-path, history-mode, route table, and event-bus inputs for `createClientRouter`. */
export interface CreateClientRouterOptions<TView extends string = string> {
  readonly routes?: ReadonlyArray<RouteDefinition<TView>>;
  readonly eventBus?: RouterEventBusLike | null;
  readonly runtimeGlobal?: RouterRuntimeGlobalLike;
  readonly override?: ResolveBasePathOptions['override'];
  readonly mountPatterns?: ResolveBasePathOptions['mountPatterns'];
  readonly defaultBasePath?: ResolveBasePathOptions['defaultBasePath'];
  readonly metaTagName?: ResolveBasePathOptions['metaTagName'];
  readonly protocol?: ResolveBasePathOptions['protocol'];
  readonly pathname?: ResolveBasePathOptions['pathname'];
  readonly historyMode?: HistoryModeOption;
  readonly beforeNavigate?: BeforeNavigateGuard<TView>;
}
/** Context passed to the synchronous `beforeNavigate` navigation guard. */
export interface BeforeNavigateContext<TView extends string = string> {
  readonly to: RouteState<TView>;
  readonly from: RouteState<TView>;
  readonly replace: boolean;
}
/** Return value of `beforeNavigate`: `false` cancels, `string` redirects, otherwise proceeds. */
export type BeforeNavigateResult = boolean | string | void;
/** Synchronous guard invoked before committing an internal `navigate()` transition. */
export type BeforeNavigateGuard<TView extends string = string> = (
  context: BeforeNavigateContext<TView>,
) => BeforeNavigateResult;

/** Base-path- and packaged-runtime-aware SPA router managing history and route subscriptions. */
export interface ClientRouter<TView extends string = string> {
  readonly basePath: string;
  readonly publicPath: string;
  readonly packaged: boolean;
  readonly historyMode: HistoryMode;
  getCurrent(): RouteState<TView>;
  resolveCurrent(): RouteState<TView>;
  navigate(targetAppPath: string, options?: { replace?: boolean }): RouteState<TView>;
  start(): Unsubscribe;
  subscribe(listener: (state: RouteState<TView>) => void): Unsubscribe;
  resolveHref(appPath: string): string;
  resolveAsset(assetPath: string): string;
}
/** Parsed application path and query split from a navigation target. */
export interface ParsedAppTarget {
  readonly path: string;
  readonly queryText: string;
  readonly query: Record<string, string>;
  readonly routeWithQuery: string;
}
/** Context used to resolve an application route into a browser-facing href. */
export interface HrefContext {
  readonly basePath: string;
  readonly mode: HistoryMode;
  readonly packaged: boolean;
}
/** Resolved browser href plus optional hash fragment for hash-mode navigation. */
export interface ResolvedBrowserHref {
  readonly href: string;
  readonly hashFragment: string | null;
}
/** Location context read by the browser runtime adapter. */
export interface RouteLocationContext {
  readonly basePath: string;
  readonly mode: HistoryMode;
  readonly packaged: boolean;
}
/** Parsed application route read from the current browser location. */
export interface BrowserRouteLocation {
  readonly path: string;
  readonly query: Record<string, string>;
}
/** Browser mutation request passed to the runtime navigation adapter. */
export interface BrowserNavigationRequest {
  readonly action: 'push' | 'replace';
  readonly href: string;
  readonly hashFragment: string | null;
  readonly mode: HistoryMode;
  readonly packaged: boolean;
}
