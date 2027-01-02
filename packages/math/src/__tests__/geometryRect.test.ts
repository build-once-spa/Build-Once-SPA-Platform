import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { rectCenter, rectIntersectionArea, rectsOverlap } from '@build-once-spa/math/geometry';

describe('@build-once-spa/math/geometryRect', () => {
  it('computes rect center, AABB overlap, and intersection area', () => {
    const a = {
      left: 0,
      top: 0,
      width: 100,
      height: 50,
    };
    const b = {
      left: 50,
      top: 25,
      width: 100,
      height: 50,
    };
    const c = {
      left: 200,
      top: 0,
      width: 50,
      height: 50,
    };

    assert.deepEqual(rectCenter(a), { x: 50, y: 25 });
    assert.equal(rectsOverlap(a, b), true);
    assert.equal(rectsOverlap(a, c), false);
    assert.equal(rectIntersectionArea(a, b), 50 * 25);
    assert.equal(rectIntersectionArea(a, c), 0);
    assert.equal(rectsOverlap(a, {
      left: 0,
      top: 0,
      width: 0,
      height: 10,
    }), false);
  });
});
