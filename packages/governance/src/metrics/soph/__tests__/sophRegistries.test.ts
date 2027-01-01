import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SOPH_ATTRIBUTION_KIND, isSophAttributionKind } from '../sophRegistries.ts';

describe('sophRegistries', () => {
  it('exposes frozen attribution kinds and type guard', () => {
    assert.equal(Object.isFrozen(SOPH_ATTRIBUTION_KIND), true);
    assert.equal(isSophAttributionKind('introduced'), true);
    assert.equal(isSophAttributionKind('own-modified'), true);
    assert.equal(isSophAttributionKind('other-modified'), true);
    assert.equal(isSophAttributionKind('unknown'), false);
  });
});
