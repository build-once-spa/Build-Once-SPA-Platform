import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRouteViewIndex, preloadInitialRoute } from '../index.ts';
import type { BootRouteEntry, BootRouterLike } from '../index.ts';

interface AppRoute extends BootRouteEntry<'home' | 'detail' | 'settings'> {
  readonly loader: string;
}

const ROUTES: readonly AppRoute[] = [
  { path: '/', view: 'home', loader: 'home-primary' },
  { path: '/home-alias', view: 'home', loader: 'home-alias' },
  { path: '/detail/:id', view: 'detail', loader: 'detail-chunk' },
];

describe('app-boot routePreload', () => {
  it('createRouteViewIndex builds a first-wins Map keyed by view', () => {
    const index = createRouteViewIndex(ROUTES);
    assert.equal(index.size, 2);
    assert.equal(index.get('home')?.loader, 'home-primary');
    assert.equal(index.get('detail')?.loader, 'detail-chunk');
    assert.equal(index.get('settings'), undefined);
  });

  it('preloadInitialRoute resolves via routeIndex and runs preload + onPreload', async () => {
    const events: string[] = [];
    const routeIndex = createRouteViewIndex(ROUTES);
    const router: BootRouterLike<'home' | 'detail' | 'settings'> = {
      resolveCurrent: () => ({ path: '/detail/42', matched: { view: 'detail' } }),
    };

    const matched = await preloadInitialRoute({
      routes: ROUTES,
      routeIndex,
      router,
      preload: async (route) => {
        events.push(`preload:${route.loader}`);
      },
      onPreload: (route) => {
        events.push(`onPreload:${route.view}`);
      },
    });

    assert.equal(matched?.loader, 'detail-chunk');
    assert.deepEqual(events, ['preload:detail-chunk', 'onPreload:detail']);
  });

  it('preloadInitialRoute falls back to resolveFallback when router match is missing', async () => {
    const preloaded: string[] = [];
    const fallbackRoute: AppRoute = {
      path: '/settings',
      view: 'settings',
      loader: 'settings-chunk',
    };
    const router: BootRouterLike<'home' | 'detail' | 'settings'> = {
      resolveCurrent: () => ({ path: '/settings', matched: null }),
    };

    const matched = await preloadInitialRoute({
      routes: ROUTES,
      router,
      resolveFallback: (path) => (path === '/settings' ? fallbackRoute : undefined),
      preload: (route) => {
        preloaded.push(route.loader);
      },
    });

    assert.equal(matched, fallbackRoute);
    assert.deepEqual(preloaded, ['settings-chunk']);
  });

  it('preloadInitialRoute returns undefined without calling preload when nothing matches', async () => {
    let called = false;
    const router: BootRouterLike<'home' | 'detail' | 'settings'> = {
      resolveCurrent: () => ({ path: '/unknown', matched: undefined }),
    };

    const matched = await preloadInitialRoute({
      routes: ROUTES,
      router,
      preload: () => {
        called = true;
      },
    });

    assert.equal(matched, undefined);
    assert.equal(called, false);
  });
});
