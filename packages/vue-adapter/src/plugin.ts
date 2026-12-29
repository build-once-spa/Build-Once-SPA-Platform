import { inject } from 'vue';
import type { App, InjectionKey, Plugin } from 'vue';
import {
  getRuntimeBasePathSnapshot,
  resolveAppRedirectUrl,
  resolveBasePath,
  resolveStaticAssetUrl,
  toRouterBasename,
} from '@build-once-spa/runtime-base-path';
import type {
  AppRedirectOptions,
  ResolveBasePathOptions,
  RuntimeBasePathSnapshot,
} from '@build-once-spa/runtime-base-path';

/** Reactive-free Vue 3 injected runtime base-path API exposing asset and redirect URL builders. */
export interface VueRuntimeBasePath extends RuntimeBasePathSnapshot {
  /** Resolves a local static asset path (e.g. `/images/logo.svg`) under the active mount prefix. */
  assetUrl: (assetPath: string) => string;
  /** Builds a full-page redirect URL anchored to the active mount prefix. */
  redirectUrl: (routePath: string, origin?: string) => string;
}

export const RUNTIME_BASE_PATH_KEY: InjectionKey<VueRuntimeBasePath> = Symbol(
  '@build-once-spa/vue:runtime-base-path',
);

const buildRuntimeBasePathApi = (
  options?: ResolveBasePathOptions,
): VueRuntimeBasePath => {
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
};

/**
 * Vue 3 plugin that resolves the runtime base path once at startup and injects
 * `useRuntimeBasePath()` plus `$assetUrl` / `$basePath` global template helpers.
 */
export const createRuntimeBasePathPlugin = (
  options?: ResolveBasePathOptions,
): Plugin => {
  return {
    install(app: App) {
      const api = buildRuntimeBasePathApi(options);
      app.provide(RUNTIME_BASE_PATH_KEY, api);
      app.config.globalProperties['$basePath'] = api.basePath;
      app.config.globalProperties['$assetUrl'] = api.assetUrl;
    },
  };
};

/**
 * Vue 3 composable returning `{ basePath, publicPath, routerBasename, assetUrl, redirectUrl }`.
 * Falls back cleanly to a live snapshot if called outside `createRuntimeBasePathPlugin`.
 */
export const useRuntimeBasePath = (
  fallbackOptions?: ResolveBasePathOptions,
): VueRuntimeBasePath => {
  const injected = inject(RUNTIME_BASE_PATH_KEY, null);
  return injected ?? buildRuntimeBasePathApi(fallbackOptions);
};

/**
 * Computes the base argument for Vue Router's `createWebHistory(getVueRouterBase())`.
 */
export const getVueRouterBase = (options?: ResolveBasePathOptions): string => {
  return toRouterBasename(resolveBasePath(options));
};
