import { stripBasePath } from '@build-once-spa/runtime-base-path';
import { createDefaultWindow } from './browserWindow.ts';
import { HISTORY_MODE, NAVIGATION_ACTION } from './constants.ts';
import { parseQuery } from './queryString.ts';
import { normalizeAppPath } from './urlPath.ts';
import type {
  BrowserNavigationRequest,
  BrowserRouteLocation,
  RouteLocationContext,
  RouterHistoryLike,
  RouterLocationLike,
  RouterRuntimeGlobalLike,
  RouterWindowLike,
} from './types.ts';

/** Resolves an injected or browser `window`-like object without throwing in SSR. */
export const resolveRuntimeWindow = (
  runtimeGlobal?: RouterRuntimeGlobalLike,
): RouterWindowLike | null => {
  if (runtimeGlobal !== undefined) return runtimeGlobal;
  return createDefaultWindow();
};

const readHashRoute = (location: RouterLocationLike): BrowserRouteLocation => {
  const rawHash = location.hash ?? '';
  const withoutHash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  if (!withoutHash) return { path: '/', query: {} };

  const queryIndex = withoutHash.indexOf('?');
  const rawPath = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  const queryText = queryIndex === -1 ? '' : withoutHash.slice(queryIndex + 1);
  return { path: normalizeAppPath(rawPath || '/'), query: parseQuery(queryText) };
};

/** Reads the active application route from a window-like object for the resolved history mode. */
export const readBrowserRoute = (
  windowLike: RouterWindowLike | null,
  context: RouteLocationContext,
): BrowserRouteLocation => {
  const location = windowLike?.location;
  if (!location) return { path: '/', query: {} };
  if (context.mode === HISTORY_MODE.HASH) return readHashRoute(location);

  const pathname = location.pathname ?? '/';
  return {
    path: stripBasePath(pathname, context.basePath),
    query: parseQuery(location.search ?? ''),
  };
};

/** Reads a browser-facing address string (pathname + search + hash) when a location exists. */
export const readBrowserHref = (location: RouterLocationLike | undefined): string | undefined => {
  if (!location || typeof location.pathname !== 'string' || location.pathname.length === 0) {
    return undefined;
  }

  return `${location.pathname}${location.search ?? ''}${location.hash ?? ''}`;
};

const applyHistoryNavigation = (
  history: RouterHistoryLike | undefined,
  request: BrowserNavigationRequest,
): void => {
  if (request.action === NAVIGATION_ACTION.REPLACE) {
    if (typeof history?.replaceState === 'function') {
      history.replaceState({}, '', request.href);
    }
    return;
  }

  if (typeof history?.pushState === 'function') {
    history.pushState({}, '', request.href);
  }
};

const tryReplaceState = (history: RouterHistoryLike | undefined, href: string): boolean => {
  if (typeof history?.replaceState !== 'function') return false;

  try {
    history.replaceState({}, '', href);
    return true;
  } catch {
    return false;
  }
};

const applyHashNavigation = (
  location: RouterLocationLike | undefined,
  history: RouterHistoryLike | undefined,
  request: BrowserNavigationRequest,
): void => {
  if (!location) return;

  if (request.packaged) {
    if (request.action === NAVIGATION_ACTION.REPLACE && tryReplaceState(history, request.href)) return;
    if (request.action === NAVIGATION_ACTION.REPLACE && request.hashFragment !== null && typeof location.replace === 'function') {
      location.replace(request.hashFragment);
      return;
    }
    if (request.hashFragment !== null) location.hash = request.hashFragment;
    return;
  }

  if (request.action === NAVIGATION_ACTION.REPLACE && tryReplaceState(history, request.href)) return;
  if (request.action === NAVIGATION_ACTION.PUSH && typeof history?.pushState === 'function') {
    history.pushState({}, '', request.href);
    return;
  }
  if (request.hashFragment !== null) location.hash = request.hashFragment;
};

/** Applies a push/replace navigation request to the window-like object without throwing in SSR. */
export const applyBrowserNavigation = (
  windowLike: RouterWindowLike | null,
  request: BrowserNavigationRequest,
): void => {
  if (!windowLike?.location) return;
  if (request.mode === HISTORY_MODE.HASH) {
    applyHashNavigation(windowLike.location, windowLike.history, request);
    return;
  }

  applyHistoryNavigation(windowLike.history, request);
};
