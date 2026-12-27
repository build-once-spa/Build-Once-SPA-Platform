import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { drawFmvSensorFrame } from '../fmvCanvasRenderer.ts';

describe('examples/mission-console fmv fmvCanvasRenderer', () => {
  it('exports drawFmvSensorFrame for offline EO/IR and FLIR thermal canvas rendering', () => {
    assert.equal(typeof drawFmvSensorFrame, 'function');
    assert.equal(drawFmvSensorFrame.length, 5);
  });
});
