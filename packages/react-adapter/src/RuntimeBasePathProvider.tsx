import React, { createContext, useContext, useMemo } from 'react';
import {
  getRuntimeBasePathSnapshot,
  resolveAppRedirectUrl,
  resolveStaticAssetUrl,
  toRouterBasename,
  resolveBasePath,
} from '@build-once-spa/runtime-base-path';
import type {
  AppRedirectOptions,
  ResolveBasePathOptions,
  RuntimeBasePathSnapshot,
} from '@build-once-spa/runtime-base-path';

/** React Context value exposing the active runtime base-path snapshot and URL builders. */
export interface RuntimeBasePathContextValue extends RuntimeBasePathSnapshot {
  /** Resolves a local static asset path (e.g. `/images/logo.svg`) under the active mount prefix. */
  assetUrl: (assetPath: string) => string;
  /** Builds a full-page redirect URL anchored to the active mount prefix. */
  redirectUrl: (routePath: string, origin?: string) => string;
}

const defaultSnapshot = getRuntimeBasePathSnapshot();

const RuntimeBasePathContext = createContext<RuntimeBasePathContextValue>({
  ...defaultSnapshot,
  assetUrl: (assetPath) =>
    resolveStaticAssetUrl(assetPath, { basePath: defaultSnapshot.basePath }),
  redirectUrl: (routePath, origin) =>
    resolveAppRedirectUrl(routePath, {
      basePath: defaultSnapshot.basePath,
      ...(origin !== undefined ? { origin } : {}),
    }),
});

/** Props for `RuntimeBasePathProvider`, optionally overriding base-path resolution rules. */
export interface RuntimeBasePathProviderProps {
  /** Optional resolution configuration (custom mount patterns, override, meta tag). */
  options?: ResolveBasePathOptions;
  children: React.ReactNode;
}

/**
 * Provides runtime base-path state and URL helpers throughout a React component tree.
 * Pair with `setWebpackPublicPath()` in your Webpack entry file before dynamic `import('./bootstrap')`.
 */
export function RuntimeBasePathProvider({
  options,
  children,
}: RuntimeBasePathProviderProps): React.ReactElement {
  const value = useMemo<RuntimeBasePathContextValue>(() => {
    const snapshot = getRuntimeBasePathSnapshot(options);

    return {
      ...snapshot,
      assetUrl: (assetPath: string) =>
        resolveStaticAssetUrl(assetPath, {
          ...options,
          basePath: snapshot.basePath,
        }),
      redirectUrl: (routePath: string, origin?: string) => {
        const redirectOptions: AppRedirectOptions = {
          ...options,
          basePath: snapshot.basePath,
          ...(origin ? { origin } : {}),
        };
        return resolveAppRedirectUrl(routePath, redirectOptions);
      },
    };
  }, [options]);

  return (
    <RuntimeBasePathContext.Provider value={value}>
      {children}
    </RuntimeBasePathContext.Provider>
  );
}

/**
 * Returns `{ basePath, publicPath, routerBasename, assetUrl, redirectUrl }`
 * from the nearest `RuntimeBasePathProvider`.
 */
export function useRuntimeBasePath(): RuntimeBasePathContextValue {
  return useContext(RuntimeBasePathContext);
}

/**
 * Computes the `basename` prop for React Router (`<BrowserRouter basename={...}>`
 * or `createBrowserRouter(routes, { basename })`).
 */
export function getReactRouterBasename(
  options?: ResolveBasePathOptions,
): string {
  return toRouterBasename(resolveBasePath(options));
}
