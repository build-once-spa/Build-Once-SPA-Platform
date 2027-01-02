import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeScrollSnapOffset, computeVirtualWindowRange } from '@build-once-spa/math/scroll';

describe('@build-once-spa/math/scrollWindow', () => {
  it('computes virtual window range and scroll snap offsets safely', () => {
    assert.deepEqual(computeVirtualWindowRange({ totalItems: 0 }), {
      startIndex: 0,
      endIndex: -1,
      visibleCount: 0,
      offsetPx: 0,
      totalSizePx: 0,
    });
    const win = computeVirtualWindowRange({
      totalItems: 1000,
      itemSize: 200,
      viewportSize: 1000,
      scrollOffset: 2000,
      overscan: 2,
    });
    assert.deepEqual([
      win.startIndex,
      win.endIndex,
      win.visibleCount,
      win.offsetPx,
      win.totalSizePx,
    ], [
      8,
      17,
      10,
      1600,
      200_000,
    ]);
    assert.equal(computeScrollSnapOffset(260, 200, 1000), 200);
    assert.equal(computeScrollSnapOffset(980, 200, 900), 900);
    assert.equal(computeScrollSnapOffset(150, 0, 500), 150);
  });
});
