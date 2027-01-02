import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildHostedHref,
  buildRouterHref,
  normalizeAppPath,
  parseAppTarget,
  resolveBrowserHref,
} from '../index.ts';

describe('client-router urlPath helpers', () => {
  it('normalizes app paths and splits targets into path, raw query, and parsed query', () => {
    assert.equal(normalizeAppPath(''), '/');
    assert.equal(normalizeAppPath('items/42/'), '/items/42');
    assert.equal(normalizeAppPath('/a//b/../c/'), '/a/c');

    assert.deepEqual(parseAppTarget('/watch/ep%2042/?tab=1&t=2'), {
      path: '/watch/ep%2042',
      queryText: 'tab=1&t=2',
      query: { tab: '1', t: '2' },
      routeWithQuery: '/watch/ep%2042?tab=1&t=2',
    });
    assert.deepEqual(parseAppTarget(''), {
      path: '/',
      queryText: '',
      query: {},
      routeWithQuery: '/',
    });
    assert.deepEqual(parseAppTarget('/plain'), {
      path: '/plain',
      queryText: '',
      query: {},
      routeWithQuery: '/plain',
    });
  });

  it('builds hosted hrefs for root and subpath base paths', () => {
    assert.equal(buildHostedHref('/watch/1?t=2', '/'), '/watch/1?t=2');
    assert.equal(buildHostedHref('/watch/1?t=2', '/previews/pr-142'), '/previews/pr-142/watch/1?t=2');
    assert.equal(buildHostedHref('watch/1', '/sub'), '/sub/watch/1');
  });

  it('resolves history and hash hrefs while leaving external URLs untouched', () => {
    const historyContext = {
      basePath: '/previews/pr-142',
      mode: 'history' as const,
      packaged: false,
    };
    assert.deepEqual(resolveBrowserHref('/items/42?x=1', historyContext), {
      href: '/previews/pr-142/items/42?x=1',
      hashFragment: null,
    });
    assert.equal(buildRouterHref('', historyContext), '/previews/pr-142/');
    assert.equal(buildRouterHref('https://cdn.example.com/x.js', historyContext), 'https://cdn.example.com/x.js');

    const packagedHash = { basePath: '/', mode: 'hash' as const, packaged: true };
    assert.deepEqual(resolveBrowserHref('/items/42?x=1', packagedHash), {
      href: '#/items/42?x=1',
      hashFragment: '#/items/42?x=1',
    });
    assert.equal(resolveBrowserHref('//cdn.example.com/x.js', packagedHash).href, '//cdn.example.com/x.js');
    assert.equal(resolveBrowserHref('//cdn.example.com/x.js', packagedHash).hashFragment, null);

    const rootHash = { basePath: '/', mode: 'hash' as const, packaged: false };
    assert.equal(resolveBrowserHref('/enclave/nipr', rootHash).href, '/#/enclave/nipr');
    assert.equal(resolveBrowserHref('/', rootHash).href, '/#/');

    const subpathHash = { basePath: '/defense', mode: 'hash' as const, packaged: false };
    assert.equal(resolveBrowserHref('/enclave/scif?mode=audit', subpathHash).href, '/defense/#/enclave/scif?mode=audit');
    assert.equal(resolveBrowserHref('', rootHash).href, '/#/');
  });
});
