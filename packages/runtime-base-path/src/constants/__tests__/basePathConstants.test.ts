import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_META_TAG_NAME, DEFAULT_MOUNT_PATTERNS, PACKAGED_APP_PROTOCOLS } from '../basePathConstants.ts';

describe('basePathConstants', () => {
  it('defines mount patterns, packaged protocols, and default meta tag name', () => {
    assert.equal(DEFAULT_META_TAG_NAME, 'app-base-path');
    assert.ok(DEFAULT_MOUNT_PATTERNS.length >= 2);
    assert.ok(PACKAGED_APP_PROTOCOLS.includes('file:'));
  });
});
