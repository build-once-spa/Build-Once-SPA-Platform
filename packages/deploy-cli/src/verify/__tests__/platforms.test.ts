import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { VERIFY_PLATFORM, VERIFY_PLATFORMS } from '../platforms.ts';

describe('verify platforms', () => {
  it('exposes frozen VERIFY_PLATFORM enum matching VERIFY_PLATFORMS', () => {
    assert.equal(Object.isFrozen(VERIFY_PLATFORM), true);
    assert.deepEqual(VERIFY_PLATFORMS, Object.values(VERIFY_PLATFORM));
  });
});
