/** Minimal route entry shape required for view-indexed route preloading. */
export type BootRouteEntry<TView extends string = string> = {
  readonly path: string;
  readonly view: TView;
};

/** Structural router contract for resolving the active route during boot. */
export type BootRouterLike<TView extends string = string> = {
  resolveCurrent(): {
    readonly path: string;
    readonly matched?: { readonly view: TView } | null | undefined;
  };
};

/** Options for {@link preloadInitialRoute}. */
export interface PreloadInitialRouteOptions<
  TView extends string = string,
  TRoute extends BootRouteEntry<TView> = BootRouteEntry<TView>,
> {
  readonly routes: ReadonlyArray<TRoute>;
  readonly routeIndex?: ReadonlyMap<TView, TRoute> | undefined;
  readonly router: BootRouterLike<TView>;
  readonly resolveFallback?: ((path: string) => TRoute | undefined) | undefined;
  readonly preload: (route: TRoute) => void | Promise<void>;
  readonly onPreload?: ((route: TRoute) => void | Promise<void>) | undefined;
}

/**
 * Builds an O(1) `Map<view, route>` index from `routes` using first-wins semantics
 * when multiple routes share the same `view`.
 */
export const createRouteViewIndex = <
  TView extends string,
  TRoute extends BootRouteEntry<TView>,
>(
  routes: ReadonlyArray<TRoute>,
): ReadonlyMap<TView, TRoute> => {
  const index = new Map<TView, TRoute>();
  for (const route of routes) {
    if (!index.has(route.view)) {
      index.set(route.view, route);
    }
  }
  return index;
};

/**
 * Resolves the initial route via `router.resolveCurrent()`, looks up the matching entry in
 * `routeIndex` (or builds one from `routes`) with optional `resolveFallback`, and runs
 * `preload` + `onPreload` concurrently.
 */
export const preloadInitialRoute = async <
  TView extends string,
  TRoute extends BootRouteEntry<TView>,
>(
  options: PreloadInitialRouteOptions<TView, TRoute>,
): Promise<TRoute | undefined> => {
  const index = options.routeIndex ?? createRouteViewIndex(options.routes);
  const current = options.router.resolveCurrent();
  const matched =
    (current.matched ? index.get(current.matched.view) : undefined) ??
    options.resolveFallback?.(current.path);
  if (!matched) return undefined;
  await Promise.all([options.preload(matched), options.onPreload?.(matched)]);
  return matched;
};
