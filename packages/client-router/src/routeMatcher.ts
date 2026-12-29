import { normalizeBasePath } from '@build-once-spa/runtime-base-path';
import type { RouteDefinition, RouteMatchResult } from './types.ts';

const safeDecodeSegment = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const splitPath = (path: string): string[] => {
  const normalized = normalizeBasePath(path || '/');
  if (normalized === '/') return [];
  return normalized.slice(1).split('/');
};

const matchSegments = (
  patternSegments: readonly string[],
  pathSegments: readonly string[],
): Record<string, string> | null => {
  const params: Record<string, string> = {};

  for (let index = 0; index < patternSegments.length; index += 1) {
    const patternSegment = patternSegments[index];
    if (patternSegment === undefined) continue;

    if (patternSegment === '*') {
      params['wildcard'] = `/${pathSegments.slice(index).join('/')}`;
      return params;
    }

    const pathSegment = pathSegments[index];
    if (pathSegment === undefined) return null;

    if (patternSegment.startsWith(':')) {
      params[patternSegment.slice(1)] = safeDecodeSegment(pathSegment);
      continue;
    }

    if (patternSegment !== pathSegment) return null;
  }

  return patternSegments.length === pathSegments.length ? params : null;
};

interface CompiledRouteEntry<TView extends string> {
  readonly route: RouteDefinition<TView>;
  readonly segments: readonly string[];
}

/** Pre-compiled route matcher function produced by `createRouteMatcher`. */
export type CompiledRouteMatcher<TView extends string = string> = (
  appPath: string,
) => RouteMatchResult<TView>;

/**
 * Compiles ordered route definitions by pre-splitting route patterns once at construction.
 * Returns a reusable matcher supporting static segments, decoded `:param` segments, and `*` wildcards.
 */
export const createRouteMatcher = <TView extends string = string>(
  routes: ReadonlyArray<RouteDefinition<TView>>,
): CompiledRouteMatcher<TView> => {
  const compiled: ReadonlyArray<CompiledRouteEntry<TView>> = routes.map((route) => ({
    route,
    segments: splitPath(route.path),
  }));

  return (appPath: string): RouteMatchResult<TView> => {
    const pathSegments = splitPath(appPath);

    for (const entry of compiled) {
      const params = matchSegments(entry.segments, pathSegments);
      if (params !== null) return { matched: entry.route, params };
    }

    return { matched: null, params: {} };
  };
};

/**
 * Matches an application path against ordered route definitions.
 * Supports static segments, decoded `:param` segments, and `*` wildcard capture.
 */
export const matchRoutePattern = <TView extends string = string>(
  routes: ReadonlyArray<RouteDefinition<TView>>,
  appPath: string,
): RouteMatchResult<TView> => {
  const pathSegments = splitPath(appPath);

  for (const route of routes) {
    const params = matchSegments(splitPath(route.path), pathSegments);
    if (params !== null) return { matched: route, params };
  }

  return { matched: null, params: {} };
};
