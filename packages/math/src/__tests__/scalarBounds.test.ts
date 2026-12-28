import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clamp, snap } from '@build-once-spa/math/scalar';

describe('@build-once-spa/math/scalarBounds', () => {
  it('clamps finite values, normalizes inverted bounds, and handles non-finite inputs', () => {
    assert.equal(clamp(5, 0, 10), 5);
    assert.equal(clamp(-3, 0, 10), 0);
    assert.equal(clamp(42, 10, 0), 10);
    assert.equal(clamp(Number.NaN, 2, 8), 2);
  });

  it('snaps finite values to step multiples offset from origin', () => {
    assert.equal(snap(23, 10), 20);
    assert.equal(snap(26, 10, 2), 22);
    assert.equal(snap(27, 10, 2), 32);
    assert.equal(snap(17, 0), 17);
  });
});
