import { isExternalUrl, normalizeBasePath } from '@build-once-spa/runtime-base-path';
import { HISTORY_MODE } from './constants.ts';
import { parseQuery } from './queryString.ts';
import type { HrefContext, ParsedAppTarget, ResolvedBrowserHref } from './types.ts';

/** Normalizes an app-internal path (leading slash, no trailing slash, no query or hash). */
export const normalizeAppPath = (rawPath: string): string => {
  const trimmed = rawPath.trim();
  return normalizeBasePath(trimmed || '/');
};

/** Splits a navigation target into normalized app path, raw query text, and parsed query map. */
export const parseAppTarget = (target: string): ParsedAppTarget => {
  const trimmed = target.trim();
  if (!trimmed) {
    return {
      path: '/',
      queryText: '',
      query: {},
      routeWithQuery: '/',
    };
  }

  const queryIndex = trimmed.indexOf('?');
  const rawPath = queryIndex === -1 ? trimmed : trimmed.slice(0, queryIndex);
  const queryText = queryIndex === -1 ? '' : trimmed.slice(queryIndex + 1);

  const path = normalizeAppPath(rawPath || '/');
  const query = parseQuery(queryText);
  const routeWithQuery = queryText ? `${path}?${queryText}` : path;
  return {
    path,
    queryText,
    query,
    routeWithQuery,
  };
};

/** Builds a hosted pathname href by prefixing the normalized app path with the active base path. */
export const buildHostedHref = (appPathWithQuery: string, basePath: string): string => {
  const normalizedRoute = appPathWithQuery.startsWith('/') ? appPathWithQuery : `/${appPathWithQuery}`;
  if (basePath === '/') return normalizedRoute;

  return `${basePath}${normalizedRoute}`;
};

/**
 * Resolves an application path into the browser-facing href and optional hash fragment
 * for the active history mode. External URLs are returned untouched in every mode.
 */
export const resolveBrowserHref = (appPath: string, context: HrefContext): ResolvedBrowserHref => {
  const trimmed = appPath.trim();
  if (!trimmed) {
    return resolveBrowserHref('/', context);
  }

  if (isExternalUrl(trimmed)) {
    return { href: trimmed, hashFragment: null };
  }

  const target = parseAppTarget(trimmed);
  if (context.mode === HISTORY_MODE.HASH) {
    const hashFragment = `#${target.routeWithQuery}`;
    if (context.packaged) {
      return { href: hashFragment, hashFragment };
    }

    const basePrefix = context.basePath === '/' ? '' : context.basePath;
    return { href: `${basePrefix}/${hashFragment}`, hashFragment };
  }

  return { href: buildHostedHref(target.routeWithQuery, context.basePath), hashFragment: null };
};

/** Convenience wrapper returning only the browser-facing href for one app path. */
export const buildRouterHref = (appPath: string, context: HrefContext): string => {
  return resolveBrowserHref(appPath, context).href;
};
