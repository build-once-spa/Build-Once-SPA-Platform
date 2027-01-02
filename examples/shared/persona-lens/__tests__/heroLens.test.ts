import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEMO_LENS_STORAGE_KEY,
  parseLensParam,
  persistDemoLens,
  renderHeroLensStrip,
  resolveInitialDemoLens,
} from '../heroLens.ts';

describe('examples/shared heroLens', () => {
  it('parses lens aliases, resolves initial query lens, and renders role callout strip', () => {
    assert.equal(DEMO_LENS_STORAGE_KEY, 'bos-demo-lens');
    assert.equal(parseLensParam('engineer'), 'staff');
    assert.equal(parseLensParam('PM'), 'em-pm');
    assert.equal(parseLensParam('unknown'), null);
    assert.equal(resolveInitialDemoLens('?lens=cto'), 'cto');
    assert.equal(resolveInitialDemoLens(''), 'staff');

    persistDemoLens('designer');
    const html = renderHeroLensStrip(
      [
        {
          id: 'staff',
          label: 'Staff Eng',
          headline: 'Zero rebuilds',
          focusTag: 'arch',
          bullets: [],
          metrics: [],
        },
        {
          id: 'cto',
          label: 'CTO',
          headline: 'Lower TCO',
          focusTag: 'cost',
          bullets: [],
          metrics: [],
        },
      ],
      'cto',
    );
    assert.ok(html.includes('Why this matters to a CTO'));
  });

  it('syncs ?lens through the shared query helper preserving other params, hash, and history state', () => {
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const replaced: Array<{ readonly data: unknown; readonly url: string | URL | null | undefined }> = [];
    const mockWindow = {
      location: {
        pathname: '/portal/',
        search: '?lens=staff&keep=1',
        hash: '#top',
        protocol: 'https:',
        href: 'https://example.com/portal/?lens=staff&keep=1#top',
        origin: 'https://example.com',
        replace() { },
        assign() { },
      },
      history: {
        state: { persisted: true },
        pushState() { },
        replaceState: (data: unknown, _unused: string, url?: string | URL | null) => {
          replaced.push({ data, url });
        },
      },
      addEventListener() { },
      removeEventListener() { },
    };
    Object.defineProperty(globalThis, 'window', {
      value: mockWindow,
      configurable: true,
      writable: true,
    });
    try {
      persistDemoLens('cto');
    } finally {
      if (originalWindow === undefined) {
        Reflect.deleteProperty(globalThis, 'window');
      } else {
        Object.defineProperty(globalThis, 'window', originalWindow);
      }
    }

    assert.deepEqual(replaced, [{ data: { persisted: true }, url: '/portal/?lens=cto&keep=1#top' }]);
  });
});
