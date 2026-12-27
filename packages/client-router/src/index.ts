export { createClientRouter } from './createClientRouter.ts';
export { createLazyLoader } from './lazyLoader.ts';
export { matchRoutePattern } from './routeMatcher.ts';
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
export type {
  BrowserNavigationRequest,
  BrowserRouteLocation,
  ClientRouter,
  CreateClientRouterOptions,
  HrefContext,
  HistoryMode,
  HistoryModeOption,
  ParsedAppTarget,
  QuerySyncOptions,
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
