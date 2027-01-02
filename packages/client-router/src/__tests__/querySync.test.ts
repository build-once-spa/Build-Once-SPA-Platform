import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { replaceQueryParams, syncQueryParam } from '../index.ts';
import type { RouterHistoryLike, RouterLocationLike } from '../index.ts';

describe('client-router querySync helpers', () => {
  it('replaces query params while preserving pathname, hash, other params, and history state', () => {
    const calls: Array<{ data: unknown; url: string | URL | null | undefined }> = [];
    const location: RouterLocationLike = {
      pathname: '/app/settings',
      search: '?lens=designer&keep=1',
      hash: '#view',
    };
    const history: RouterHistoryLike = {
      state: { preserved: true },
      replaceState: (data, _unused, url) => { calls.push({ data, url }); },
    };

    const url = replaceQueryParams(
      { lens: 'cto', keep: null, added: 2 },
      { location, history },
    );
    assert.equal(url, '/app/settings?lens=cto&added=2#view');
    assert.deepEqual(calls, [{ data: { preserved: true }, url: '/app/settings?lens=cto&added=2#view' }]);

    const explicitState = replaceQueryParams(
      { lens: 'staff' },
      { location, history, historyState: { explicit: true } },
    );
    assert.equal(explicitState, '/app/settings?lens=staff&keep=1#view');
    assert.deepEqual(calls[1], { data: { explicit: true }, url: '/app/settings?lens=staff&keep=1#view' });
  });

  it('supports runtimeGlobal, href-only locations, and single-key sync', () => {
    const updates: Array<string | URL | null | undefined> = [];
    const runtimeGlobal = {
      location: { href: 'https://app.example.com/portal/items?tab=one#top' },
      history: {
        replaceState: (_data: unknown, _unused: string, url?: string | URL | null) => { updates.push(url); },
      },
    };

    const next = syncQueryParam('tab', 'two', { runtimeGlobal });
    assert.equal(next, '/portal/items?tab=two#top');
    assert.deepEqual(updates, ['/portal/items?tab=two#top']);

    const removed = syncQueryParam('tab', undefined, { runtimeGlobal });
    assert.equal(removed, '/portal/items#top');

    const malformed = replaceQueryParams({ a: '1' }, {
      location: { href: 'not a valid url' },
      history: { replaceState: () => { } },
    });
    assert.equal(malformed, '');
  });

  it('returns empty string without throwing when browser history or location is unavailable', () => {
    assert.equal(replaceQueryParams({ lens: 'cto' }), '');
    assert.equal(replaceQueryParams({ lens: 'cto' }, { location: { pathname: '/x' } }), '');
    assert.equal(
      replaceQueryParams({ lens: 'cto' }, { location: {}, history: { replaceState: () => { } } }),
      '',
    );

    const throwingHistory: RouterHistoryLike = {
      replaceState: () => { throw new Error('blocked'); },
    };
    assert.equal(
      replaceQueryParams({ lens: 'cto' }, {
        location: {
          pathname: '/x',
          search: '',
          hash: '',
        }, history: throwingHistory
      }),
      '',
    );
  });
});
