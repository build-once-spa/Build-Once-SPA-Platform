import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createRouteMatcher, matchRoutePattern } from '../index.ts';

const routes = [
  { path: '/', view: 'home', title: 'Home' },
  { path: '/watch/:id', view: 'player' },
  { path: '/files/*', view: 'files' },
  { path: '/orgs/:org/users/:id', view: 'user' },
  { path: '*', view: 'not-found' },
] as const;

describe('client-router routeMatcher', () => {
  it('matches static, parameterized, and wildcard routes in order', () => {
    const home = matchRoutePattern(routes, '/');
    assert.equal(home.matched?.view, 'home');
    assert.equal(home.matched?.title, 'Home');
    assert.deepEqual(home.params, {});

    const player = matchRoutePattern(routes, '/watch/ep%201/');
    assert.equal(player.matched?.view, 'player');
    assert.equal(player.params['id'], 'ep 1');

    const nested = matchRoutePattern(routes, '/orgs/acme/users/42?tab=profile');
    assert.equal(nested.matched?.view, 'user');
    assert.equal(nested.params['org'], 'acme');
    assert.equal(nested.params['id'], '42');

    const files = matchRoutePattern(routes, '/files/a/b/c');
    assert.equal(files.matched?.view, 'files');
    assert.equal(files.params['wildcard'], '/a/b/c');

    const fallback = matchRoutePattern(routes, '/unknown/path');
    assert.equal(fallback.matched?.view, 'not-found');
    assert.equal(fallback.params['wildcard'], '/unknown/path');
  });

  it('handles malformed escapes, missing matches, and non-string routes safely', () => {
    const malformed = matchRoutePattern(routes, '/watch/%E0%A4%A');
    assert.equal(malformed.params['id'], '%E0%A4%A');

    const unknown = matchRoutePattern(routes.slice(0, 4), '/missing');
    assert.equal(unknown.matched, null);
    assert.deepEqual(unknown.params, {});

    const empty = matchRoutePattern([], '/anything');
    assert.equal(empty.matched, null);

    const wildcardRoot = matchRoutePattern([{ path: '*', view: 'any' }], '/');
    assert.equal(wildcardRoot.matched?.view, 'any');
    assert.equal(wildcardRoot.params['wildcard'], '/');
  });

  it('compiles route patterns once via createRouteMatcher and matches identically', () => {
    const matchRoute = createRouteMatcher(routes);

    const home = matchRoute('/');
    assert.equal(home.matched?.view, 'home');
    assert.deepEqual(home.params, {});

    const player = matchRoute('/watch/ep%202/');
    assert.equal(player.matched?.view, 'player');
    assert.equal(player.params['id'], 'ep 2');

    const files = matchRoute('/files/docs/readme.md');
    assert.equal(files.matched?.view, 'files');
    assert.equal(files.params['wildcard'], '/docs/readme.md');

    const emptyMatcher = createRouteMatcher([]);
    assert.equal(emptyMatcher('/anything').matched, null);
  });
});
