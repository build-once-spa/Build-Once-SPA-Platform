import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EventBus, EventHandler } from '../index.ts';

describe('@build-once-spa/contracts/events', () => {
  it('supports typed EventBus emit/on/off lifecycle and generic compatibility', () => {
    type DemoEvents = { 'route:change': { path: string } };
    const listeners = new Set<EventHandler<{ path: string }>>();

    const bus: EventBus<DemoEvents> = {
      emit: (_type, detail) => {
        for (const fn of listeners) fn(detail);
        return listeners.size;
      },
      on: (_type, handler) => {
        listeners.add(handler);
        return () => { listeners.delete(handler); };
      },
    };

    const seen: string[] = [];
    const unsub = bus.on?.('route:change', (detail) => seen.push(detail.path));
    assert.equal(bus.emit('route:change', { path: '/home' }), 1);
    unsub?.();
    assert.equal(bus.emit('route:change', { path: '/next' }), 0);
    assert.deepEqual(seen, ['/home']);
  });
});
