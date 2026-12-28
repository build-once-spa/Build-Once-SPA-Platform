import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ReactiveStore, Signal, StateListener } from '../index.ts';

describe('@build-once-spa/contracts/state', () => {
  it('supports ReactiveStore and derived Signal subscriptions', () => {
    let state = { count: 0, label: 'idle' };
    const listeners = new Set<StateListener<typeof state>>();

    const store: ReactiveStore<typeof state> = {
      getState: () => state,
      setState: (updater) => {
        state = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
        for (const listener of listeners) listener(state);
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
      },
      select: (selector): Signal<ReturnType<typeof selector>> => ({
        get: () => selector(state),
        subscribe: (listener) => store.subscribe((next) => listener(selector(next))),
      }),
    };

    const countSignal = store.select?.((s) => s.count);
    const observed: number[] = [];
    const unsub = countSignal?.subscribe((v) => observed.push(v));
    store.setState({ count: 2 });
    store.setState((prev) => ({ ...prev, count: prev.count + 3 }));
    unsub?.();
    assert.equal(countSignal?.get(), 5);
    assert.deepEqual(observed, [2, 5]);
  });
});
