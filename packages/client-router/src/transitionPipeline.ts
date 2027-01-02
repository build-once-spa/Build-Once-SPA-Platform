import { isExternalUrl } from '@build-once-spa/runtime-base-path';
import { NAVIGATION_ACTION } from './constants.ts';
import { queriesEqual } from './queryString.ts';
import type { CompiledRouteMatcher } from './routeMatcher.ts';
import type { RouterStateContainer } from './routerState.ts';
import type { RouterTransport } from './routerTransport.ts';
import type { BeforeNavigateGuard, RouteState } from './types.ts';
import { parseAppTarget } from './urlPath.ts';

const MAX_REDIRECT_DEPTH = 10;

/** Dependencies required by `createTransitionPipeline`. */
interface TransitionPipelineDeps<TView extends string = string> {
  readonly transport: RouterTransport;
  readonly matchRoute: CompiledRouteMatcher<TView>;
  readonly state: RouterStateContainer<TView>;
  readonly beforeNavigate?: BeforeNavigateGuard<TView>;
}

/** Navigation transition pipeline supporting `beforeNavigate` cancel/redirect and loop protection. */
interface TransitionPipeline<TView extends string = string> {
  navigate(targetAppPath: string, options?: { replace?: boolean }): RouteState<TView>;
}

/**
 * Creates the navigation transition pipeline executing target parsing, route matching,
 * synchronous `beforeNavigate` guards (cancel on `false`, redirect on `string` with loop guard),
 * browser history mutation, and state notification.
 */
export const createTransitionPipeline = <TView extends string = string>(
  deps: TransitionPipelineDeps<TView>,
): TransitionPipeline<TView> => {
  const { transport, matchRoute, state, beforeNavigate } = deps;

  const navigate = (
    targetAppPath: string,
    navigateOptions: { replace?: boolean } = {},
  ): RouteState<TView> => {
    const replace = navigateOptions.replace === true;
    const visitedTargets = new Set<string>();
    let candidateTarget = typeof targetAppPath === 'string' ? targetAppPath.trim() : '';

    for (let hop = 0; hop <= MAX_REDIRECT_DEPTH; hop += 1) {
      const target = candidateTarget || '/';
      const current = state.getCurrent();
      if (isExternalUrl(target)) return { ...current, href: target };

      const parsed = parseAppTarget(target);
      if (visitedTargets.has(parsed.routeWithQuery)) return current;
      visitedTargets.add(parsed.routeWithQuery);

      const { matched, params } = matchRoute(parsed.path);
      const nextState: RouteState<TView> = {
        path: parsed.path,
        params,
        query: parsed.query,
        matched,
        href: transport.resolveHref(target),
      };

      if (beforeNavigate) {
        const decision = beforeNavigate({ to: nextState, from: current, replace });
        if (decision === false) return current;
        if (typeof decision === 'string') {
          candidateTarget = decision.trim();
          continue;
        }
      }

      const sameLocation = parsed.path === current.path && queriesEqual(parsed.query, current.query);
      const action = replace || sameLocation ? NAVIGATION_ACTION.REPLACE : NAVIGATION_ACTION.PUSH;
      const href = transport.commitNavigation(target, action);
      return state.notify({ ...nextState, href });
    }

    return state.getCurrent();
  };

  return Object.freeze({ navigate });
};
