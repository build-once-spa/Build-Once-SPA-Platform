import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveBasePath } from '@build-once-spa/runtime-base-path';

describe('template-spa-zero-dep runtime base path', () => {
  it('resolves subpath mounts deterministically', () => {
    assert.equal(resolveBasePath({ pathname: '/previews/pr-1/about' }), '/previews/pr-1');
  });
});
