import { createRouteMatcher } from './routeMatcher.ts';
import { createRouterState } from './routerState.ts';
import { createRouterTransport } from './routerTransport.ts';
import { createTransitionPipeline } from './transitionPipeline.ts';
import type {
  ClientRouter,
  CreateClientRouterOptions,
  RouteState,
  Unsubscribe,
} from './types.ts';

/**
 * Creates a base-path- and packaged-runtime-aware SPA router managing route resolution,
 * history mutation, subscriptions, and popstate/hashchange listeners.
 */
export const createClientRouter = <TView extends string = string>(
  options: CreateClientRouterOptions<TView> = {},
): ClientRouter<TView> => {
  const transport = createRouterTransport(options);
  const matchRoute = createRouteMatcher(options.routes ?? []);
  const state = createRouterState<TView>(options.eventBus ?? null);
  const pipeline = createTransitionPipeline({
    transport,
    matchRoute,
    state,
    ...(options.beforeNavigate !== undefined ? { beforeNavigate: options.beforeNavigate } : {}),
  });

  const resolveCurrent = (): RouteState<TView> => {
    const location = transport.readLocation();
    const { matched, params } = matchRoute(location.path);
    return state.notify({
      path: location.path,
      params,
      query: location.query,
      matched,
      ...(location.href !== undefined ? { href: location.href } : {}),
    });
  };

  const navigate = (
    targetAppPath: string,
    navigateOptions: { replace?: boolean } = {},
  ): RouteState<TView> => pipeline.navigate(targetAppPath, navigateOptions);

  const start = (): Unsubscribe => {
    const stopListening = transport.listen(() => {
      resolveCurrent();
    });
    resolveCurrent();
    return stopListening;
  };

  return Object.freeze({
    basePath: transport.basePath,
    publicPath: transport.publicPath,
    packaged: transport.packaged,
    historyMode: transport.historyMode,
    getCurrent: state.getCurrent,
    resolveCurrent,
    navigate,
    start,
    subscribe: state.subscribe,
    resolveHref: transport.resolveHref,
    resolveAsset: transport.resolveAsset,
  });
};
