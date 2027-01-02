import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyBrowserNavigation,
  readBrowserHref,
  readBrowserRoute,
  resolveRuntimeWindow,
} from '../browserRuntime.ts';
import type { BrowserNavigationRequest, RouterHistoryLike, RouterLocationLike } from '../index.ts';

function makeLocation(patch: Partial<RouterLocationLike> = {}): RouterLocationLike {
  return {
    pathname: '/app/',
    search: '',
    hash: '',
    protocol: 'https:',
    ...patch,
  };
}

describe('client-router browserRuntime adapter', () => {
  it('resolves explicit windows and returns null when no browser window exists', () => {
    const injected = { location: makeLocation() };
    assert.equal(resolveRuntimeWindow(injected), injected);
    if (typeof globalThis.window === 'undefined') {
      assert.equal(resolveRuntimeWindow(), null);
    } else {
      assert.ok(resolveRuntimeWindow() !== null);
    }
  });

  it('reads hosted and hash routes with queries and falls back safely without a location', () => {
    const hosted = readBrowserRoute(
      { location: makeLocation({ pathname: '/previews/pr-77/items/9', search: '?tab=episodes' }) },
      { basePath: '/previews/pr-77', mode: 'history', packaged: false },
    );
    assert.equal(hosted.path, '/items/9');
    assert.deepEqual(hosted.query, { tab: 'episodes' });

    const hashed = readBrowserRoute(
      { location: makeLocation({ pathname: '/defense/', hash: '#/enclave/airgap?mode=audit' }) },
      { basePath: '/defense', mode: 'hash', packaged: false },
    );
    assert.equal(hashed.path, '/enclave/airgap');
    assert.deepEqual(hashed.query, { mode: 'audit' });

    const emptyHash = readBrowserRoute(
      { location: makeLocation({ hash: '' }) },
      { basePath: '/', mode: 'hash', packaged: true },
    );
    assert.deepEqual(emptyHash, { path: '/', query: {} });

    const missing = readBrowserRoute(null, { basePath: '/', mode: 'history', packaged: false });
    assert.deepEqual(missing, { path: '/', query: {} });

    const missingPathname = readBrowserRoute(
      { location: {} },
      { basePath: '/', mode: 'history', packaged: false },
    );
    assert.equal(missingPathname.path, '/');
  });

  it('reads browser-facing hrefs from complete or partial locations', () => {
    assert.equal(readBrowserHref(undefined), undefined);
    assert.equal(readBrowserHref({}), undefined);
    assert.equal(readBrowserHref(makeLocation({
      pathname: '/x',
      search: '?a=1',
      hash: '#h',
    })), '/x?a=1#h');
    assert.equal(readBrowserHref(makeLocation({ pathname: '/x', search: '', hash: '' })), '/x');
  });

  it('applies history-mode push and replace navigation and no-ops without history', () => {
    const pushed: Array<string | URL | null | undefined> = [];
    const replaced: Array<string | URL | null | undefined> = [];
    const history: RouterHistoryLike = {
      pushState: (_data, _unused, url) => { pushed.push(url); },
      replaceState: (_data, _unused, url) => { replaced.push(url); },
    };
    const windowLike = { location: makeLocation(), history };
    const pushRequest: BrowserNavigationRequest = {
      action: 'push',
      href: '/next',
      hashFragment: null,
      mode: 'history',
      packaged: false,
    };
    const replaceRequest: BrowserNavigationRequest = {
      ...pushRequest,
      action: 'replace',
      href: '/replaced',
    };

    applyBrowserNavigation(windowLike, pushRequest);
    applyBrowserNavigation(windowLike, replaceRequest);
    applyBrowserNavigation({ location: makeLocation() }, pushRequest);
    applyBrowserNavigation({ location: makeLocation(), history: {} }, replaceRequest);
    applyBrowserNavigation(null, pushRequest);

    assert.deepEqual(pushed, ['/next']);
    assert.deepEqual(replaced, ['/replaced']);
  });

  it('applies hash-mode navigation for packaged and hosted runtimes with fallbacks', () => {
    const pushed: Array<string | URL | null | undefined> = [];
    const replaced: Array<string | URL | null | undefined> = [];
    const history: RouterHistoryLike = {
      pushState: (_data, _unused, url) => { pushed.push(url); },
      replaceState: (_data, _unused, url) => { replaced.push(url); },
    };
    const hostedLocation = makeLocation({ pathname: '/defense/' });
    const hostedPush: BrowserNavigationRequest = {
      action: 'push',
      href: '/defense/#/enclave/a',
      hashFragment: '#/enclave/a',
      mode: 'hash',
      packaged: false,
    };
    const hostedReplace: BrowserNavigationRequest = {
      ...hostedPush,
      action: 'replace',
      href: '/defense/#/enclave/b',
    };

    applyBrowserNavigation({ location: hostedLocation, history }, hostedPush);
    applyBrowserNavigation({ location: hostedLocation, history }, hostedReplace);
    applyBrowserNavigation(null, hostedPush);
    assert.deepEqual(pushed, ['/defense/#/enclave/a']);
    assert.deepEqual(replaced, ['/defense/#/enclave/b']);

    const hashPush: BrowserNavigationRequest = {
      action: 'push',
      href: '#/enclave/a',
      hashFragment: '#/enclave/a',
      mode: 'hash',
      packaged: true,
    };
    const packagedLocation = makeLocation({ protocol: 'file:' });
    applyBrowserNavigation({ location: packagedLocation, history }, hashPush);
    assert.equal(packagedLocation.hash, '#/enclave/a');

    const replaceLocation = makeLocation({ protocol: 'file:' });
    applyBrowserNavigation({ location: replaceLocation, history }, {
      ...hashPush,
      action: 'replace',
      href: '#/enclave/b',
      hashFragment: '#/enclave/b',
    });
    assert.deepEqual(replaced, ['/defense/#/enclave/b', '#/enclave/b']);

    const throwingHistory: RouterHistoryLike = {
      replaceState: () => { throw new Error('blocked'); },
      pushState: () => { throw new Error('blocked'); },
    };
    const replacedUrls: string[] = [];
    const replaceFallback = makeLocation({
      protocol: 'file:',
      replace: (url) => { replacedUrls.push(url); },
    });
    applyBrowserNavigation({ location: replaceFallback, history: throwingHistory }, {
      ...hashPush,
      action: 'replace',
      href: '#/enclave/c',
      hashFragment: '#/enclave/c',
    });
    assert.deepEqual(replacedUrls, ['#/enclave/c']);

    const hashFallback = makeLocation({ protocol: 'file:' });
    applyBrowserNavigation({ location: hashFallback, history: throwingHistory }, {
      ...hashPush,
      action: 'replace',
      href: '#/enclave/d',
      hashFragment: '#/enclave/d',
    });
    assert.equal(hashFallback.hash, '#/enclave/d');

    const hostedFallback = makeLocation({ pathname: '/defense/' });
    applyBrowserNavigation({ location: hostedFallback }, { ...hostedPush, hashFragment: '#/enclave/hosted' });
    assert.equal(hostedFallback.hash, '#/enclave/hosted');

    const hostedReplaceFallback = makeLocation({ pathname: '/defense/' });
    applyBrowserNavigation({ location: hostedReplaceFallback }, { ...hostedReplace, hashFragment: '#/enclave/replaced' });
    assert.equal(hostedReplaceFallback.hash, '#/enclave/replaced');
  });
});
