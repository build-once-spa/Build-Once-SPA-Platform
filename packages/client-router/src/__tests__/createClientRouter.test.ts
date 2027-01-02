import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createClientRouter } from '../index.ts';
import type {
  RouteDefinition,
  RouterEventBusLike,
  RouterRuntimeGlobalLike,
} from '../index.ts';

type View = 'home' | 'details' | 'player' | 'not-found';

const routes: ReadonlyArray<RouteDefinition<View>> = [
  { path: '/', view: 'home' },
  { path: '/items/:id', view: 'details' },
  { path: '/watch/:id', view: 'player' },
  { path: '*', view: 'not-found' },
];

function createHistoryRecorder(): {
  runtime: RouterRuntimeGlobalLike;
  pushed: Array<string | URL | null | undefined>;
  replaced: Array<string | URL | null | undefined>;
} {
  const pushed: Array<string | URL | null | undefined> = [];
  const replaced: Array<string | URL | null | undefined> = [];
  const runtime: RouterRuntimeGlobalLike = {
    location: {
      protocol: 'https:',
      pathname: '/',
      search: '',
      hash: '',
    },
    history: {
      pushState: (_data, _unused, url) => { pushed.push(url); },
      replaceState: (_data, _unused, url) => { replaced.push(url); },
    },
  };
  return { runtime, pushed, replaced };
}

describe('client-router createClientRouter', () => {
  it('resolves hosted subpath basePath, params, query, assets, and hrefs', () => {
    const runtime: RouterRuntimeGlobalLike = {
      location: {
        protocol: 'https:',
        pathname: '/previews/pr-77/items/doc-9',
        search: '?tab=episodes',
        hash: '',
      },
    };
    const router = createClientRouter({ routes, runtimeGlobal: runtime });

    const current = router.resolveCurrent();
    assert.equal(router.packaged, false);
    assert.equal(router.historyMode, 'history');
    assert.equal(router.basePath, '/previews/pr-77');
    assert.equal(router.publicPath, '/previews/pr-77/');
    assert.equal(current.path, '/items/doc-9');
    assert.equal(current.params['id'], 'doc-9');
    assert.equal(current.query['tab'], 'episodes');
    assert.equal(current.matched?.view, 'details');
    assert.equal(current.href, '/previews/pr-77/items/doc-9?tab=episodes');
    assert.equal(router.resolveAsset('/img/a.png'), '/previews/pr-77/img/a.png');
    assert.equal(router.resolveAsset('https://cdn.example.com/a.png'), 'https://cdn.example.com/a.png');
    assert.equal(router.resolveHref('/watch/doc-9'), '/previews/pr-77/watch/doc-9');
  });

  it('resolves root mounts, override precedence, and mountPatterns', () => {
    const root = createClientRouter({
      routes,
      runtimeGlobal: {
        location: {
          protocol: 'https:',
          pathname: '/',
          search: '',
          hash: '',
        }
      },
    });
    assert.equal(root.basePath, '/');
    assert.equal(root.publicPath, '/');
    assert.equal(root.resolveCurrent().matched?.view, 'home');
    assert.equal(root.resolveHref('/items/42?x=1'), '/items/42?x=1');
    assert.equal(root.resolveAsset('assets/app.js'), '/assets/app.js');

    const overridden = createClientRouter({
      override: '/custom-mount/',
      mountPatterns: ['/ignored'],
      runtimeGlobal: { location: { protocol: 'https:', pathname: '/previews/pr-9/x' } },
    });
    assert.equal(overridden.basePath, '/custom-mount');

    const custom = createClientRouter({
      mountPatterns: [/^\/tenant-[a-z0-9]+/],
      runtimeGlobal: { location: { protocol: 'https:', pathname: '/tenant-42/dashboard' } },
    });
    assert.equal(custom.basePath, '/tenant-42');
    assert.equal(custom.resolveCurrent().path, '/dashboard');
  });

  it('supports synthetic SSR base resolution options without a browser window', () => {
    const synthetic = createClientRouter({
      routes,
      protocol: 'https:',
      pathname: '/previews/pr-142/items/doc-9',
    });
    assert.equal(synthetic.basePath, '/previews/pr-142');
    assert.equal(synthetic.packaged, false);
    assert.equal(synthetic.resolveCurrent().path, '/items/doc-9');
    assert.equal(synthetic.resolveCurrent().params['id'], 'doc-9');

    const packagedSynthetic = createClientRouter({ protocol: 'file:', pathname: '/opt/tv/index.html' });
    assert.equal(packagedSynthetic.packaged, true);
    assert.equal(packagedSynthetic.historyMode, 'hash');
    assert.equal(packagedSynthetic.resolveHref('/watch/1'), '#/watch/1');
  });

  it('resolves packaged file:// and app:// hash routes, queries, and relative assets', () => {
    const runtime: RouterRuntimeGlobalLike = {
      location: {
        protocol: 'file:',
        pathname: '/opt/tv/index.html',
        hash: '#/watch/ep-42?t=10',
        origin: 'null',
        href: 'file:///opt/tv/index.html',
      },
      history: { pushState() { }, replaceState() { } },
      addEventListener() { },
      removeEventListener() { },
    };
    const router = createClientRouter({ routes, runtimeGlobal: runtime });

    const initial = router.resolveCurrent();
    assert.equal(router.packaged, true);
    assert.equal(router.historyMode, 'hash');
    assert.equal(router.publicPath, './');
    assert.equal(initial.path, '/watch/ep-42');
    assert.equal(initial.matched?.view, 'player');
    assert.equal(initial.params['id'], 'ep-42');
    assert.equal(initial.query['t'], '10');
    assert.equal(initial.href, '/opt/tv/index.html#/watch/ep-42?t=10');
    assert.equal(router.resolveAsset('/img/a.png'), './img/a.png');
    assert.equal(router.resolveHref('/items/42'), '#/items/42');

    const nav = router.navigate('/watch/ep-99?t=25', { replace: true });
    assert.equal(nav.path, '/watch/ep-99');
    assert.equal(nav.params['id'], 'ep-99');
    assert.equal(nav.query['t'], '25');
    assert.equal(nav.href, '#/watch/ep-99?t=25');

    const appRuntime: RouterRuntimeGlobalLike = {
      location: { protocol: 'app:', pathname: '/app/index.html', hash: '#/items/7' },
    };
    const appRouter = createClientRouter({ routes, runtimeGlobal: appRuntime });
    assert.equal(appRouter.packaged, true);
    assert.equal(appRouter.resolveCurrent().params['id'], '7');
    assert.equal(appRouter.resolveAsset('img/cover.png'), './img/cover.png');
  });

  it('supports explicit hosted hash mode with base-path-prefixed hash URLs', () => {
    const pushed: Array<string | URL | null | undefined> = [];
    const replaced: Array<string | URL | null | undefined> = [];
    const runtime: RouterRuntimeGlobalLike = {
      location: {
        protocol: 'https:',
        pathname: '/defense/',
        search: '',
        hash: '#/enclave/nipr',
      },
      history: {
        pushState: (_data, _unused, url) => { pushed.push(url); },
        replaceState: (_data, _unused, url) => { replaced.push(url); },
      },
    };
    const router = createClientRouter({
      routes: [
        { path: '/', view: 'home' },
        { path: '/enclave/:id', view: 'player' },
      ],
      historyMode: 'hash',
      override: '/defense',
      runtimeGlobal: runtime,
    });

    assert.equal(router.historyMode, 'hash');
    assert.equal(router.packaged, false);
    const current = router.resolveCurrent();
    assert.equal(current.path, '/enclave/nipr');
    assert.equal(current.params['id'], 'nipr');
    assert.equal(router.resolveHref('/enclave/scif?mode=audit'), '/defense/#/enclave/scif?mode=audit');

    const nav = router.navigate('/enclave/scif?mode=audit');
    assert.equal(nav.params['id'], 'scif');
    assert.equal(nav.query['mode'], 'audit');
    assert.equal(nav.href, '/defense/#/enclave/scif?mode=audit');
    assert.deepEqual(pushed, ['/defense/#/enclave/scif?mode=audit']);

    router.navigate('/enclave/scif?mode=audit', { replace: true });
    assert.deepEqual(replaced, ['/defense/#/enclave/scif?mode=audit']);

    const rootHash = createClientRouter({
      historyMode: 'hash',
      runtimeGlobal: { location: { protocol: 'https:', pathname: '/', hash: '#/x' } },
    });
    assert.equal(rootHash.resolveCurrent().path, '/x');
    assert.equal(rootHash.resolveHref('/enclave/a'), '/#/enclave/a');
  });

  it('notifies subscribers, emits router:change, and preserves push/replace dedupe semantics', () => {
    const changes: string[] = [];
    const eventBus: RouterEventBusLike = {
      emit: (type, detail) => {
        if (type === 'router:change' && typeof detail === 'object' && detail !== null && 'path' in detail) {
          const path = Reflect.get(detail, 'path');
          if (typeof path === 'string') changes.push(path);
        }
        return detail;
      },
    };
    const { runtime, pushed, replaced } = createHistoryRecorder();
    const router = createClientRouter({
      routes,
      eventBus,
      runtimeGlobal: runtime,
    });

    const observed: string[] = [];
    const unsubscribe = router.subscribe((state) => observed.push(state.path));
    router.navigate('/items/123');
    unsubscribe();
    router.navigate('/watch/123');
    assert.deepEqual(observed, ['/items/123']);
    assert.deepEqual(changes, ['/items/123', '/watch/123']);

    router.navigate('/live-tv');
    router.navigate('/live-tv');
    router.navigate('/live-tv');
    assert.deepEqual(pushed, ['/items/123', '/watch/123', '/live-tv']);
    assert.deepEqual(replaced, ['/live-tv', '/live-tv']);

    router.navigate('/items/55/');
    router.navigate('/items/55');
    assert.equal(pushed[pushed.length - 1], '/items/55');

    router.navigate('/items/66?a=1&b=2');
    router.navigate('/items/66?b=2&a=1');
    assert.equal(pushed[pushed.length - 1], '/items/66?a=1&b=2');
    assert.equal(router.getCurrent().path, '/items/66');

    router.navigate('/watch/9', { replace: true });
    assert.equal(replaced[replaced.length - 1], '/watch/9');
    assert.equal(router.getCurrent().href, '/watch/9');
  });

  it('leaves external URLs untouched for href, asset, and navigate calls', () => {
    const { runtime, pushed, replaced } = createHistoryRecorder();
    const events: string[] = [];
    const router = createClientRouter({
      routes,
      eventBus: { emit: () => events.push('emitted') },
      runtimeGlobal: runtime,
    });
    router.resolveCurrent();
    events.length = 0;

    assert.equal(router.resolveHref('https://example.com/login'), 'https://example.com/login');
    assert.equal(router.resolveHref('//cdn.example.com/x'), '//cdn.example.com/x');
    assert.equal(router.resolveAsset('https://cdn.example.com/a.js'), 'https://cdn.example.com/a.js');
    const state = router.navigate('https://example.com/logout');
    assert.equal(state.href, 'https://example.com/logout');
    assert.equal(state.path, '/');
    assert.deepEqual(pushed, []);
    assert.deepEqual(replaced, []);
    assert.deepEqual(events, []);
  });

  it('resolves unknown routes deterministically and supports wildcard routes', () => {
    const router = createClientRouter({
      routes: routes.slice(0, 3),
      runtimeGlobal: { location: { protocol: 'https:', pathname: '/missing', search: '' } },
    });
    const current = router.resolveCurrent();
    assert.equal(current.matched, null);
    assert.deepEqual(current.params, {});

    const wildcard = createClientRouter({
      routes,
      runtimeGlobal: { location: { protocol: 'https:', pathname: '/missing', search: '' } },
    });
    assert.equal(wildcard.resolveCurrent().matched?.view, 'not-found');
    assert.equal(wildcard.resolveCurrent().params['wildcard'], '/missing');
  });

  it('starts popstate and hashchange listeners with idempotent cleanup', () => {
    const handlers = new Map<string, () => void>();
    let added = 0;
    let removed = 0;
    const location = {
      protocol: 'https:',
      pathname: '/first',
      search: '',
      hash: '',
    };
    const runtime: RouterRuntimeGlobalLike = {
      location,
      addEventListener: (type, listener) => {
        added += 1;
        handlers.set(type, listener);
      },
      removeEventListener: (type, listener) => {
        removed += 1;
        if (handlers.get(type) === listener) handlers.delete(type);
      },
    };
    const router = createClientRouter({ routes, runtimeGlobal: runtime });
    const observed: string[] = [];
    router.subscribe((state) => observed.push(state.path));

    const stop = router.start();
    assert.equal(added, 1);
    assert.equal(handlers.has('popstate'), true);
    assert.equal(router.getCurrent().path, '/first');

    location.pathname = '/watch/42';
    handlers.get('popstate')?.();
    assert.equal(router.getCurrent().path, '/watch/42');
    assert.deepEqual(observed, ['/first', '/watch/42']);

    stop();
    stop();
    assert.equal(removed, 1);
    assert.equal(handlers.has('popstate'), false);

    const hashHandlers = new Map<string, () => void>();
    const hashLocation = {
      protocol: 'file:',
      pathname: '/opt/index.html',
      search: '',
      hash: '#/one',
    };
    const hashRouter = createClientRouter({
      routes,
      runtimeGlobal: {
        location: hashLocation,
        addEventListener: (type, listener) => { hashHandlers.set(type, listener); },
        removeEventListener: (type) => { hashHandlers.delete(type); },
      },
    });
    const stopHash = hashRouter.start();
    assert.equal(hashHandlers.has('hashchange'), true);
    assert.equal(hashRouter.getCurrent().path, '/one');

    hashLocation.hash = '#/two?x=1';
    hashHandlers.get('hashchange')?.();
    assert.equal(hashRouter.getCurrent().path, '/two');
    assert.equal(hashRouter.getCurrent().query['x'], '1');
    stopHash();
    stopHash();
    assert.equal(hashHandlers.has('hashchange'), false);
  });

  it('never throws in SSR/no-DOM environments and keeps cleanup idempotent', () => {
    if (typeof globalThis.window !== 'undefined') return;

    const router = createClientRouter();
    assert.equal(router.basePath, '/');
    assert.equal(router.publicPath, '/');
    assert.equal(router.packaged, false);
    assert.equal(router.historyMode, 'history');

    const initial = router.resolveCurrent();
    assert.equal(initial.href, undefined);
    assert.deepEqual(initial, {
      path: '/',
      params: {},
      query: {},
      matched: null,
    });

    const next = router.navigate('/items/1?x=2');
    assert.equal(next.path, '/items/1');
    assert.equal(next.query['x'], '2');
    assert.equal(next.href, '/items/1?x=2');
    assert.equal(router.resolveAsset('assets/app.js'), '/assets/app.js');
    assert.equal(router.resolveHref('/items/1'), '/items/1');

    const stop = router.start();
    stop();
    stop();
    const unsubscribe = router.subscribe(() => { });
    unsubscribe();
    unsubscribe();
  });

  it('handles packaged hash navigation fallback branches', () => {
    const hashLocation = {
      protocol: 'file:',
      pathname: '/opt/index.html',
      hash: '',
      replace: (url: string) => { replaced.push(url); },
    };
    const replaced: string[] = [];
    const runtime: RouterRuntimeGlobalLike = {
      location: hashLocation,
      history: {
        replaceState: () => { throw new Error('file history blocked'); },
      },
    };
    const router = createClientRouter({ routes, runtimeGlobal: runtime });
    router.resolveCurrent();
    router.navigate('/watch/1', { replace: true });
    assert.deepEqual(replaced, ['#/watch/1']);

    const noReplaceLocation = { protocol: 'file:', pathname: '/opt/index.html', hash: '' };
    const fallbackRouter = createClientRouter({
      routes,
      runtimeGlobal: { location: noReplaceLocation, history: { replaceState: () => { throw new Error('blocked'); } } },
    });
    fallbackRouter.navigate('/watch/2', { replace: true });
    assert.equal(noReplaceLocation.hash, '#/watch/2');
  });

  it('supports synchronous beforeNavigate cancel, redirect, and loop guard', () => {
    const { runtime, pushed } = createHistoryRecorder();
    const router = createClientRouter({
      routes: [
        { path: '/', view: 'home' },
        { path: '/items/:id', view: 'details' },
        { path: '/watch/:id', view: 'player', requiresAuth: true },
        { path: '/login', view: 'not-found' },
      ],
      runtimeGlobal: runtime,
      beforeNavigate: ({ to }) => {
        if (to.path === '/items/blocked') return false;
        if (to.matched?.requiresAuth) return '/login';
        if (to.path === '/loop-a') return '/loop-b';
        if (to.path === '/loop-b') return '/loop-a';
        return undefined;
      },
    });

    assert.equal(router.navigate('/items/1').path, '/items/1');
    assert.equal(router.navigate('/items/blocked').path, '/items/1');
    assert.equal(router.navigate('/watch/99').path, '/login');
    assert.equal(router.navigate('/loop-a').path, '/login');
    assert.deepEqual(pushed, ['/items/1', '/login']);
  });
});
