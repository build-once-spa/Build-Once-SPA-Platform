import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inverseLerp, lerp, remap } from '@build-once-spa/math/scalar';

describe('@build-once-spa/math/scalarLerp', () => {
  it('computes lerp, inverseLerp, and remap deterministically', () => {
    assert.equal(lerp(10, 20, 0.25), 12.5);
    assert.equal(inverseLerp(10, 20, 15), 0.5);
    assert.equal(inverseLerp(5, 5, 5), 0);
    assert.equal(remap(50, 0, 100, 0, 1), 0.5);
    assert.equal(remap(150, 0, 100, 0, 1, true), 1);
  });
});
