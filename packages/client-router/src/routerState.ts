import type { RouteState, RouterEventBusLike, Unsubscribe } from './types.ts';

const ROUTER_CHANGE_EVENT = 'router:change';

/** Reactive route state container managing subscribers and `router:change` EventBus emissions. */
export interface RouterStateContainer<TView extends string = string> {
  getCurrent(): RouteState<TView>;
  notify(nextState: RouteState<TView>): RouteState<TView>;
  subscribe(listener: (state: RouteState<TView>) => void): Unsubscribe;
}

/** Creates the reactive router state container with subscriber management and EventBus emission. */
export const createRouterState = <TView extends string = string>(
  eventBus: RouterEventBusLike | null = null,
): RouterStateContainer<TView> => {
  const listeners = new Set<(state: RouteState<TView>) => void>();
  let current: RouteState<TView> = {
    path: '/',
    params: {},
    query: {},
    matched: null,
  };

  const getCurrent = (): RouteState<TView> => current;

  const notify = (nextState: RouteState<TView>): RouteState<TView> => {
    current = nextState;
    for (const listener of listeners) listener(current);
    eventBus?.emit(ROUTER_CHANGE_EVENT, current);
    return current;
  };

  const subscribe = (listener: (state: RouteState<TView>) => void): Unsubscribe => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return Object.freeze({
    getCurrent,
    notify,
    subscribe,
  });
};
