import {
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
import { HISTORY_MODE } from './constants.ts';
import { buildBasePathOptions, resolveEffectiveGlobal, resolveHistoryMode } from './routerOptions.ts';
import { resolveBrowserHref } from './urlPath.ts';
import type {
  CreateClientRouterOptions,
  HistoryMode,
  HrefContext,
  Unsubscribe,
} from './types.ts';

/** Snapshot of the browser location read by `RouterTransport`. */
interface TransportLocationSnapshot {
  readonly path: string;
  readonly query: Record<string, string>;
  readonly href?: string;
}

/** Encapsulated base-path, history/hash navigation, DOM listener, and asset/href transport. */
export interface RouterTransport {
  readonly basePath: string;
  readonly publicPath: string;
  readonly packaged: boolean;
  readonly historyMode: HistoryMode;
  readLocation(): TransportLocationSnapshot;
  commitNavigation(targetAppPath: string, action: 'push' | 'replace'): string;
  listen(onRouteChange: () => void): Unsubscribe;
  resolveHref(appPath: string): string;
  resolveAsset(assetPath: string): string;
}

/**
 * Creates the browser/SSR transport layer managing base-path resolution,
 * packaged/hash/history navigation, DOM event listeners, and href/asset resolution.
 */
export const createRouterTransport = <TView extends string = string>(
  options: CreateClientRouterOptions<TView> = {},
): RouterTransport => {
  const runtimeGlobal = resolveEffectiveGlobal(options);
  const basePathOptions = buildBasePathOptions(options, runtimeGlobal);
  const basePath = resolveBasePath(basePathOptions);
  const packaged = isPackagedAppRuntime(basePathOptions);
  const historyMode = resolveHistoryMode(options.historyMode, packaged);

  const publicPath = toPublicPath(basePath, { packagedApp: packaged });
  const context: HrefContext = { basePath, mode: historyMode, packaged };

  const readLocation = (): TransportLocationSnapshot => {
    const windowLike = resolveRuntimeWindow(runtimeGlobal);
    const location = readBrowserRoute(windowLike, context);
    const href = readBrowserHref(windowLike?.location);
    return {
      path: location.path,
      query: location.query,
      ...(href !== undefined ? { href } : {}),
    };
  };

  const commitNavigation = (targetAppPath: string, action: 'push' | 'replace'): string => {
    const resolved = resolveBrowserHref(targetAppPath, context);
    const windowLike = resolveRuntimeWindow(runtimeGlobal);

    if (windowLike) {
      applyBrowserNavigation(windowLike, {
        action,
        href: resolved.href,
        hashFragment: resolved.hashFragment,
        mode: historyMode,
        packaged,
      });
    }
    return resolved.href;
  };

  const listen = (onRouteChange: () => void): Unsubscribe => {
    const windowLike = resolveRuntimeWindow(runtimeGlobal);
    const eventType = historyMode === HISTORY_MODE.HASH ? 'hashchange' : 'popstate';
    windowLike?.addEventListener?.(eventType, onRouteChange);
    let active = true;

    return () => {
      if (!active) return;
      active = false;
      windowLike?.removeEventListener?.(eventType, onRouteChange);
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
    historyMode,
    readLocation,
    commitNavigation,
    listen,
    resolveHref,
    resolveAsset,
  });
};
