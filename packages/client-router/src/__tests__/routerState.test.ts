import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRouterState } from '../routerState.ts';
import type { RouteState, RouterEventBusLike } from '../types.ts';

type View = 'home' | 'player';

describe('client-router routerState', () => {
  it('starts at root, notifies subscribers, and emits router:change on EventBus', () => {
    const events: Array<{ type: string; detail: unknown }> = [];
    const eventBus: RouterEventBusLike = {
      emit: (type, detail) => {
        events.push({ type, detail });
        return detail;
      },
    };

    const state = createRouterState<View>(eventBus);
    assert.deepEqual(state.getCurrent(), {
      path: '/',
      params: {},
      query: {},
      matched: null,
    });

    const observed: Array<RouteState<View>> = [];
    const unsubscribe = state.subscribe((next) => { observed.push(next); });

    const first: RouteState<View> = {
      path: '/watch/10',
      params: { id: '10' },
      query: { t: '30' },
      matched: { path: '/watch/:id', view: 'player' },
      href: '/watch/10?t=30',
    };
    const committed = state.notify(first);
    assert.deepEqual(committed, first);
    assert.deepEqual(state.getCurrent(), first);
    assert.deepEqual(observed, [first]);
    assert.deepEqual(events, [{ type: 'router:change', detail: first }]);

    unsubscribe();
    unsubscribe();
    state.notify({
      path: '/',
      params: {},
      query: {},
      matched: { path: '/', view: 'home' },
    });
    assert.equal(observed.length, 1);
    assert.equal(events.length, 2);
  });
});
