import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRouteMatcher } from '../routeMatcher.ts';
import { createRouterState } from '../routerState.ts';
import { createRouterTransport } from '../routerTransport.ts';
import { createTransitionPipeline } from '../transitionPipeline.ts';
import type { BeforeNavigateGuard, RouteDefinition, RouterRuntimeGlobalLike } from '../types.ts';

type View = 'home' | 'login' | 'items' | 'admin';

const routes: ReadonlyArray<RouteDefinition<View>> = [
  { path: '/', view: 'home' },
  { path: '/login', view: 'login' },
  { path: '/items/:id', view: 'items' },
  { path: '/admin', view: 'admin', requiresAuth: true },
];

function createHarness(beforeNavigate?: BeforeNavigateGuard<View>) {
  const pushed: Array<string | URL | null | undefined> = [];
  const replaced: Array<string | URL | null | undefined> = [];
  const runtimeGlobal: RouterRuntimeGlobalLike = {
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
  const transport = createRouterTransport({ routes, runtimeGlobal });
  const matchRoute = createRouteMatcher(routes);
  const state = createRouterState<View>();
  const pipeline = createTransitionPipeline({
    transport,
    matchRoute,
    state,
    ...(beforeNavigate !== undefined ? { beforeNavigate } : {}),
  });
  return {
    state,
    pipeline,
    pushed,
    replaced,
  };
}

describe('client-router transitionPipeline', () => {
  it('cancels navigation when beforeNavigate returns false without mutating history or state', () => {
    const observed: string[] = [];
    const { state, pipeline, pushed, replaced } = createHarness(({ to }) => {
      if (to.matched?.requiresAuth) return false;
      return true;
    });
    state.subscribe((next) => { observed.push(next.path); });

    const allowed = pipeline.navigate('/items/42');
    assert.equal(allowed.path, '/items/42');
    assert.deepEqual(pushed, ['/items/42']);

    const cancelled = pipeline.navigate('/admin');
    assert.equal(cancelled.path, '/items/42');
    assert.equal(state.getCurrent().path, '/items/42');
    assert.deepEqual(pushed, ['/items/42']);
    assert.deepEqual(replaced, []);
    assert.deepEqual(observed, ['/items/42']);
  });

  it('redirects when beforeNavigate returns a string target and preserves replace option', () => {
    const { state, pipeline, pushed, replaced } = createHarness(({ to }) => {
      if (to.path === '/admin') return '/login?next=/admin';
      return undefined;
    });

    const redirected = pipeline.navigate('/admin', { replace: true });
    assert.equal(redirected.path, '/login');
    assert.equal(redirected.query['next'], '/admin');
    assert.equal(state.getCurrent().matched?.view, 'login');
    assert.deepEqual(pushed, []);
    assert.deepEqual(replaced, ['/login?next=/admin']);
  });

  it('stops redirect cycles and excessive redirect chains via loop guard', () => {
    const cycle = createHarness(({ to }) => {
      if (to.path === '/a') return '/b';
      if (to.path === '/b') return '/a';
      return undefined;
    });
    cycle.pipeline.navigate('/items/1');
    const cycleResult = cycle.pipeline.navigate('/a');
    assert.equal(cycleResult.path, '/items/1');
    assert.deepEqual(cycle.pushed, ['/items/1']);

    let hops = 0;
    const runaway = createHarness(() => {
      hops += 1;
      return `/items/${hops}`;
    });
    const runawayResult = runaway.pipeline.navigate('/items/0');
    assert.equal(runawayResult.path, '/');
    assert.equal(runaway.pushed.length, 0);
  });
});
