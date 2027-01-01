import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HTTP_DEFAULTS } from '../httpDefaults.ts';

describe('HTTP_DEFAULTS', () => {
  it('exposes frozen canonical HTTP timeout defaults', () => {
    assert.equal(Object.isFrozen(HTTP_DEFAULTS), true);
    assert.equal(HTTP_DEFAULTS.timeoutMs, 10_000);
  });
});
