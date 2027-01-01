import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CANARY_CHANNEL, isCanaryChannel } from '../canaryEnums.ts';

describe('cdk-spa-preview canaryEnums', () => {
  it('validates canary channel overrides with a frozen enum', () => {
    assert.equal(Object.isFrozen(CANARY_CHANNEL), true);
    assert.equal(isCanaryChannel('canary'), true);
    assert.equal(isCanaryChannel('stable'), true);
    assert.equal(isCanaryChannel('beta'), false);
    assert.equal(isCanaryChannel(null), false);
  });
});
