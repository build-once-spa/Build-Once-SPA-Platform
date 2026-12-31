import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  STALE_BASE_DEFAULT_REFS,
  STALE_BASE_FINDING_CODE,
  STALE_BASE_MODE,
  isStaleBaseMode,
} from '../staleBaseDefaults.ts';

describe('staleBaseDefaults', () => {
  it('freezes closed-world mode/refs and validates StaleBaseMode at runtime', () => {
    assert.equal(Object.isFrozen(STALE_BASE_MODE), true);
    assert.equal(Object.isFrozen(STALE_BASE_DEFAULT_REFS), true);
    assert.equal(STALE_BASE_FINDING_CODE, 'STALE_BASE_BRANCH');
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.WARN), true);
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.ERROR), true);
    assert.equal(isStaleBaseMode('off'), false);
    assert.equal(isStaleBaseMode(null), false);
    assert.equal(isStaleBaseMode(42), false);
  });
});
