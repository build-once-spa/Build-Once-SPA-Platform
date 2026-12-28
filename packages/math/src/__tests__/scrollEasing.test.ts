import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { easeInOutCubic, easeOutCubic, interpolateScrollOffset } from '@build-once-spa/math/scroll';

describe('@build-once-spa/math/scrollEasing', () => {
  it('evaluates cubic easing curves and interpolates scroll offsets', () => {
    assert.equal(easeOutCubic(0), 0);
    assert.equal(easeOutCubic(1), 1);
    assert.equal(easeInOutCubic(0.5), 0.5);
    assert.equal(easeInOutCubic(0.25), 0.0625);
    assert.ok(interpolateScrollOffset(0, 100, 0.5) > 50);
  });
});
