import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AUTHOR_RFC_SOURCE_CONFIG,
  AUTHOR_SIBLING_REPOS,
  AUTHOR_UI_DEPENDENCY_PATTERNS,
} from '../authorOrgDefaults.ts';

describe('authorOrgDefaults', () => {
  it('exports frozen externalized personal/org preset defaults', () => {
    assert.equal(Object.isFrozen(AUTHOR_SIBLING_REPOS), true);
    assert.equal(Object.isFrozen(AUTHOR_UI_DEPENDENCY_PATTERNS), true);
    assert.equal(Object.isFrozen(AUTHOR_RFC_SOURCE_CONFIG), true);
    assert.ok(AUTHOR_SIBLING_REPOS.includes('build-once-spa-platform'));
    assert.ok(AUTHOR_UI_DEPENDENCY_PATTERNS.includes('@openwebclient/*'));
    assert.equal(AUTHOR_RFC_SOURCE_CONFIG.repo, 'bbcawodu/engineering-rfcs');
  });
});
