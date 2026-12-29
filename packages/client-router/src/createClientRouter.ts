import {
  isExternalUrl,
  isPackagedAppRuntime,
  resolveBasePath,
  resolveStaticAssetUrl,
  toPublicPath,
} from '@build-once-spa/runtime-base-path';
import {
  applyBrowserNavigation,
  readBrowserHref,
  readBrowserRoute,
  resolveRuntimeWindow,
} from './browserRuntime.ts';
import { queriesEqual } from './queryString.ts';
import { matchRoutePattern } from './routeMatcher.ts';
import { buildBasePathOptions, resolveEffectiveGlobal, resolveHistoryMode } from './routerOptions.ts';
import { parseAppTarget, resolveBrowserHref } from './urlPath.ts';
import type {
  ClientRouter,
  CreateClientRouterOptions,
  RouteState,
  Unsubscribe,
} from './types.ts';

const ROUTER_CHANGE_EVENT = 'router:change';

/**
 * Creates a base-path- and packaged-runtime-aware SPA router managing route resolution,
 * history mutation, subscriptions, and popstate/hashchange listeners.
 */
export const createClientRouter = <TView extends string = string>(
  options: CreateClientRouterOptions<TView> = {},
): ClientRouter<TView> => {
  const routes = options.routes ?? [];
  const eventBus = options.eventBus ?? null;
  const runtimeGlobal = resolveEffectiveGlobal(options);

  const basePathOptions = buildBasePathOptions(options, runtimeGlobal);
  const basePath = resolveBasePath(basePathOptions);
  const packaged = isPackagedAppRuntime(basePathOptions);
  const mode = resolveHistoryMode(options.historyMode, packaged);
  const publicPath = toPublicPath(basePath, { packagedApp: packaged });

  const context = { basePath, mode, packaged };
  const listeners = new Set<(state: RouteState<TView>) => void>();
  let current: RouteState<TView> = { path: '/', params: {}, query: {}, matched: null };

  const notify = (nextState: RouteState<TView>): RouteState<TView> => {
    current = nextState;
    for (const listener of listeners) listener(current);
    eventBus?.emit(ROUTER_CHANGE_EVENT, current);
    return current;
  };

  const resolveCurrent = (): RouteState<TView> => {
    const windowLike = resolveRuntimeWindow(runtimeGlobal);
    const location = readBrowserRoute(windowLike, context);
    const { matched, params } = matchRoutePattern(routes, location.path);
    const href = readBrowserHref(windowLike?.location);
    return notify({
      path: location.path,
      params,
      query: location.query,
      matched,
      ...(href !== undefined ? { href } : {}),
    });
  };

  const navigate = (
    targetAppPath: string,
    navigateOptions: { replace?: boolean } = {},
  ): RouteState<TView> => {
    const trimmed = typeof targetAppPath === 'string' ? targetAppPath.trim() : '';
    const target = trimmed || '/';
    if (isExternalUrl(target)) return { ...current, href: target };

    const parsed = parseAppTarget(target);
    const resolved = resolveBrowserHref(target, context);
    const replace = navigateOptions.replace === true;
    const sameLocation = parsed.path === current.path &&
      queriesEqual(parsed.query, current.query);
    const action = replace || sameLocation ? 'replace' : 'push';

    const windowLike = resolveRuntimeWindow(runtimeGlobal);
    if (windowLike) {
      applyBrowserNavigation(windowLike, {
        action,
        href: resolved.href,
        hashFragment: resolved.hashFragment,
        mode,
        packaged,
      });
    }

    const { matched, params } = matchRoutePattern(routes, parsed.path);
    return notify({
      path: parsed.path,
      params,
      query: parsed.query,
      matched,
      href: resolved.href,
    });
  };

  const subscribe = (listener: (state: RouteState<TView>) => void): Unsubscribe => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };

  const start = (): Unsubscribe => {
    const windowLike = resolveRuntimeWindow(runtimeGlobal);
    const eventType = mode === 'hash' ? 'hashchange' : 'popstate';
    const onChange = (): void => { resolveCurrent(); };

    windowLike?.addEventListener?.(eventType, onChange);
    resolveCurrent();
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      windowLike?.removeEventListener?.(eventType, onChange);
    };
  };

  const resolveHref = (appPath: string): string => resolveBrowserHref(appPath, context).href;

  const resolveAsset = (assetPath: string): string => resolveStaticAssetUrl(assetPath, {
    ...basePathOptions,
    basePath,
  });

  return Object.freeze({
    basePath,
    publicPath,
    packaged,
    historyMode: mode,
    getCurrent: () => current,
    resolveCurrent,
    navigate,
    start,
    subscribe,
    resolveHref,
    resolveAsset,
  });
};
