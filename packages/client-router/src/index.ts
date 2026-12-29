export { createClientRouter } from './createClientRouter.ts';
export { createLazyLoader } from './lazyLoader.ts';
export { createRouteMatcher, matchRoutePattern } from './routeMatcher.ts';
export {
  parseQuery,
  queriesEqual,
  serializeQuery,
  updateQueryString,
} from './queryString.ts';
export { replaceQueryParams, syncQueryParam } from './querySync.ts';
export { buildHostedHref, buildRouterHref, normalizeAppPath, parseAppTarget, resolveBrowserHref } from './urlPath.ts';

export type {
  CreateLazyLoaderOptions,
  LazyModuleLoader,
} from './lazyLoader.ts';
export type { QuerySyncOptions } from './querySync.ts';
export type { CompiledRouteMatcher } from './routeMatcher.ts';
export type {
  BeforeNavigateContext,
  BeforeNavigateGuard,
  BeforeNavigateResult,
  BrowserNavigationRequest,
  BrowserRouteLocation,
  ClientRouter,
  CreateClientRouterOptions,
  HrefContext,
  HistoryMode,
  HistoryModeOption,
  ParsedAppTarget,
  QueryUpdates,
  QueryValue,
  ResolvedBrowserHref,
  RouteDefinition,
  RouteLocationContext,
  RouteMatchResult,
  RouteState,
  RouterEventBusLike,
  RouterHistoryLike,
  RouterLocationLike,
  RouterRuntimeGlobalLike,
  RouterWindowLike,
  Unsubscribe,
} from './types.ts';
