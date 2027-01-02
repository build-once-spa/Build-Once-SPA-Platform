import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRouterTransport } from '../routerTransport.ts';
import type { RouterRuntimeGlobalLike } from '../types.ts';

describe('client-router routerTransport', () => {
  it('resolves hosted subpath basePath, hrefs, assets, and location snapshots', () => {
    const pushed: Array<string | URL | null | undefined> = [];
    const replaced: Array<string | URL | null | undefined> = [];
    const runtimeGlobal: RouterRuntimeGlobalLike = {
      location: {
        protocol: 'https:',
        pathname: '/previews/pr-12/watch/42',
        search: '?t=5',
        hash: '',
      },
      history: {
        pushState: (_data, _unused, url) => { pushed.push(url); },
        replaceState: (_data, _unused, url) => { replaced.push(url); },
      },
    };

    const transport = createRouterTransport({ routes: [], runtimeGlobal });
    assert.equal(transport.basePath, '/previews/pr-12');
    assert.equal(transport.publicPath, '/previews/pr-12/');
    assert.equal(transport.packaged, false);
    assert.equal(transport.historyMode, 'history');

    const snapshot = transport.readLocation();
    assert.equal(snapshot.path, '/watch/42');
    assert.deepEqual(snapshot.query, { t: '5' });
    assert.equal(snapshot.href, '/previews/pr-12/watch/42?t=5');

    assert.equal(transport.resolveHref('/items/7'), '/previews/pr-12/items/7');
    assert.equal(transport.resolveAsset('/img/logo.png'), '/previews/pr-12/img/logo.png');

    assert.equal(transport.commitNavigation('/items/7', 'push'), '/previews/pr-12/items/7');
    assert.equal(transport.commitNavigation('/items/7', 'replace'), '/previews/pr-12/items/7');
    assert.deepEqual(pushed, ['/previews/pr-12/items/7']);
    assert.deepEqual(replaced, ['/previews/pr-12/items/7']);
  });

  it('manages packaged hash transport and idempotent DOM listener lifecycle', () => {
    const handlers = new Map<string, () => void>();
    let removed = 0;
    const runtimeGlobal: RouterRuntimeGlobalLike = {
      location: { protocol: 'file:', pathname: '/opt/app/index.html', hash: '#/home' },
      history: { pushState() { }, replaceState() { } },
      addEventListener: (type, listener) => { handlers.set(type, listener); },
      removeEventListener: (type, listener) => {
        removed += 1;
        if (handlers.get(type) === listener) handlers.delete(type);
      },
    };

    const transport = createRouterTransport({ runtimeGlobal });
    assert.equal(transport.packaged, true);
    assert.equal(transport.historyMode, 'hash');
    assert.equal(transport.publicPath, './');
    assert.equal(transport.resolveHref('/watch/1'), '#/watch/1');
    assert.equal(transport.resolveAsset('app.js'), './app.js');

    let calls = 0;
    const stop = transport.listen(() => { calls += 1; });
    assert.equal(handlers.has('hashchange'), true);
    handlers.get('hashchange')?.();
    assert.equal(calls, 1);

    stop();
    stop();
    assert.equal(removed, 1);
    assert.equal(handlers.has('hashchange'), false);
  });
});
