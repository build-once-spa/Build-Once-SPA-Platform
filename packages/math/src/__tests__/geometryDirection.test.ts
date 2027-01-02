import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { directionalDistance, findNearestRectCandidate } from '@build-once-spa/math/geometry';

describe('@build-once-spa/math/geometryDirection', () => {
  it('scores directional distance and finds nearest candidate', () => {
    assert.equal(directionalDistance({ x: 0, y: 0 }, { x: 100, y: 0 }, 'right'), 100);
    assert.equal(directionalDistance({ x: 0, y: 0 }, { x: 80, y: 40 }, 'right', { orthogonalPenalty: 2.5 }), 180);
    assert.equal(directionalDistance({ x: 0, y: 0 }, { x: 100, y: 0 }, 'left'), Infinity);
    assert.equal(directionalDistance({ x: 0, y: 0 }, { x: 0, y: 50 }, 'down'), 50);
    assert.equal(directionalDistance({ x: 0, y: 0 }, { x: 0, y: -50 }, 'up'), 50);

    const current = {
      left: 0,
      top: 0,
      width: 100,
      height: 50,
    };
    const candidates = [{
      id: 'diag', rect: {
        left: 110,
        top: 80,
        width: 100,
        height: 50,
      }
    }, {
      id: 'row', rect: {
        left: 140,
        top: 0,
        width: 100,
        height: 50,
      }
    }];
    assert.equal(findNearestRectCandidate(current, candidates, 'right', { orthogonalPenalty: 2.75 })?.id, 'row');
    assert.equal(findNearestRectCandidate(null, candidates, 'right'), null);
  });
});
