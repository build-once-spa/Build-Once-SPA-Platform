import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isLogLevel, LOG_LEVEL } from '../enums.ts';

describe('@build-once-spa/contracts/logging enums', () => {
  it('freezes LOG_LEVEL and validates values with isLogLevel', () => {
    assert.equal(Object.isFrozen(LOG_LEVEL), true);
    assert.equal(isLogLevel(LOG_LEVEL.INFO), true);
    assert.equal(isLogLevel('unknown'), false);
  });
});
