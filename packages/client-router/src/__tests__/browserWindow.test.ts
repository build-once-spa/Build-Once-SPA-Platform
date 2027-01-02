import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDefaultWindow } from '../browserWindow.ts';

describe('client-router browserWindow adapter', () => {
  it('returns null without a browser window and adapts an injected window when present', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
    if (originalDescriptor === undefined) {
      assert.equal(createDefaultWindow(), null);
    }

    const locationCalls: Array<[string, string]> = [];
    const historyCalls: Array<[string, unknown, string, string | URL | null | undefined]> = [];
    const listeners: string[] = [];
    const mockLocation = {
      pathname: '/app/route',
      search: '?a=1',
      hash: '#top',
      protocol: 'https:',
      href: 'https://example.com/app/route?a=1#top',
      origin: 'https://example.com',
      replace: (url: string) => { locationCalls.push(['replace', url]); },
      assign: (url: string) => { locationCalls.push(['assign', url]); },
    };
    const mockWindow = {
      location: mockLocation,
      history: {
        state: { from: 'history' },
        pushState: (data: unknown, unused: string, url?: string | URL | null) => {
          historyCalls.push(['push', data, unused, url]);
        },
        replaceState: (data: unknown, unused: string, url?: string | URL | null) => {
          historyCalls.push(['replace', data, unused, url]);
        },
      },
      addEventListener: (type: string) => { listeners.push(`add:${type}`); },
      removeEventListener: (type: string) => { listeners.push(`remove:${type}`); },
    };
    Object.defineProperty(globalThis, 'window', {
      value: mockWindow,
      configurable: true,
      writable: true,
    });

    try {
      const adapter = createDefaultWindow();
      if (!adapter?.location || !adapter.history) throw new Error('Expected adapted window');

      assert.equal(adapter.location.pathname, '/app/route');
      assert.equal(adapter.location.search, '?a=1');
      assert.equal(adapter.location.hash, '#top');
      assert.equal(adapter.location.protocol, 'https:');
      assert.equal(adapter.location.href, 'https://example.com/app/route?a=1#top');
      assert.equal(adapter.location.origin, 'https://example.com');
      adapter.location.replace?.('/replaced');
      adapter.location.assign?.('/assigned');
      assert.deepEqual(locationCalls, [['replace', '/replaced'], ['assign', '/assigned']]);

      adapter.location.hash = '#next';
      assert.equal(mockLocation.hash, '#next');
      assert.deepEqual(adapter.history.state, { from: 'history' });
      adapter.history.pushState?.({ p: 1 }, '', '/pushed');
      adapter.history.replaceState?.({ r: 2 }, '', '/replaced');
      assert.deepEqual(historyCalls, [
        ['push', { p: 1 }, '', '/pushed'],
        ['replace', { r: 2 }, '', '/replaced'],
      ]);

      const listener = () => { };
      adapter.addEventListener?.('popstate', listener);
      adapter.removeEventListener?.('popstate', listener);
      assert.deepEqual(listeners, ['add:popstate', 'remove:popstate']);
    } finally {
      if (originalDescriptor === undefined) {
        Reflect.deleteProperty(globalThis, 'window');
      } else {
        Object.defineProperty(globalThis, 'window', originalDescriptor);
      }
    }
  });
});
