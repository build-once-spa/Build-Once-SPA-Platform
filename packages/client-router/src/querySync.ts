import { resolveRuntimeWindow } from './browserRuntime.ts';
import { updateQueryString } from './queryString.ts';
import type {
  QueryValue,
  RouterHistoryLike,
  RouterLocationLike,
  RouterRuntimeGlobalLike,
} from './types.ts';

/** Optional environment and history-state inputs for query replacement helpers. */
export interface QuerySyncOptions {
  readonly runtimeGlobal?: RouterRuntimeGlobalLike;
  readonly location?: RouterLocationLike;
  readonly history?: RouterHistoryLike;
  readonly historyState?: unknown;
}

interface UrlParts {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

const readUrlParts = (location: RouterLocationLike): UrlParts | null => {
  if (typeof location.pathname === 'string') {
    return {
      pathname: location.pathname,
      search: location.search ?? '',
      hash: location.hash ?? '',
    };
  }

  if (typeof location.href !== 'string' || !location.href) return null;

  try {
    const url = new URL(location.href);
    return { pathname: url.pathname, search: url.search, hash: url.hash };
  } catch {
    return null;
  }
};

/**
 * Replaces query parameters in the current browser URL via `history.replaceState`,
 * preserving pathname, hash, existing params, and history state. Nullish values delete keys.
 * Returns the updated pathname+search+hash, or `''` when no browser history is available.
 */
export const replaceQueryParams = (
  updates: Readonly<Record<string, QueryValue>>,
  options: QuerySyncOptions = {},
): string => {
  const windowLike = resolveRuntimeWindow(options.runtimeGlobal);
  const location = options.location ?? windowLike?.location;
  const history = options.history ?? windowLike?.history;
  if (!location || !history || typeof history.replaceState !== 'function') return '';

  const parts = readUrlParts(location);
  if (!parts) return '';

  const nextSearch = updateQueryString(parts.search, updates);
  const nextUrl = `${parts.pathname}${nextSearch}${parts.hash}`;
  const state = options.historyState !== undefined ? options.historyState : history.state;
  try {
    history.replaceState(state, '', nextUrl);
    return nextUrl;
  } catch {
    return '';
  }
};

/** Sets or deletes one query parameter in the current browser URL via `replaceQueryParams`. */
export const syncQueryParam = (
  key: string,
  value: QueryValue,
  options: QuerySyncOptions = {},
): string => {
  return replaceQueryParams({ [key]: value }, options);
};
