import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchBasePathPattern, readMetaBasePath } from '../matchBasePathPattern.ts';

describe('runtime-base-path matchBasePathPattern', () => {
  it('matches string prefix and anchored regex patterns on segment boundaries', () => {
    assert.equal(matchBasePathPattern('/apps/portal/home', '/apps/portal'), '/apps/portal');
    assert.equal(matchBasePathPattern('/apps/portal-v2', '/apps/portal'), null);
    assert.equal(matchBasePathPattern('/anything', '/'), '/');
    assert.equal(matchBasePathPattern('/tenants/acme/settings', /^\/tenants\/[^/]+/), '/tenants/acme');
    assert.equal(matchBasePathPattern('/other/acme', /^\/tenants\/[^/]+/), null);
  });

  it('reads trimmed meta tag content safely when document is present', () => {
    assert.equal(readMetaBasePath({}, 'app-base-path'), null);
    assert.equal(
      readMetaBasePath({ document: { querySelector: () => ({ getAttribute: () => '  /previews/pr-5  ' }) } }, 'app-base-path'),
      '/previews/pr-5',
    );
    assert.equal(
      readMetaBasePath({ document: { querySelector: () => ({ getAttribute: () => '   ' }) } }, 'app-base-path'),
      null,
    );
  });
});
