import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ARCHITECT_SITE_URL,
  DEFAULT_PLATFORM_REPO_SLUG,
  DEFAULT_PLATFORM_REPO_URL,
  DEFAULT_SECURITY_PLANE_REPO_URL,
} from '../defaults.ts';

describe('examples/shared config defaults', () => {
  it('exposes canonical repository slug and URLs for demo footers', () => {
    assert.equal(DEFAULT_PLATFORM_REPO_SLUG, 'build-once-spa/Build-Once-SPA-Platform');
    assert.equal(DEFAULT_PLATFORM_REPO_URL, `https://github.com/${DEFAULT_PLATFORM_REPO_SLUG}`);
    assert.ok(DEFAULT_SECURITY_PLANE_REPO_URL.startsWith('https://'));
    assert.ok(DEFAULT_ARCHITECT_SITE_URL.startsWith('https://'));
  });
});
