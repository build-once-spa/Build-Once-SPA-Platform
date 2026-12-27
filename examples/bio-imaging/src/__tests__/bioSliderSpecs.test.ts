import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SLICE_DEPTH_RANGE,
  WINDOW_LEVEL_RANGE,
  WINDOW_WIDTH_RANGE,
  formatRawIntensity,
} from '../bioSliderSpecs.ts';

describe('examples/bio-imaging bioSliderSpecs', () => {
  it('defines bounded 16-bit slider ranges and formats raw intensity values', () => {
    assert.equal(WINDOW_WIDTH_RANGE.min, 4000);
    assert.equal(WINDOW_LEVEL_RANGE.max, 65535);
    assert.equal(SLICE_DEPTH_RANGE.fallback, 0.5);
    assert.equal(formatRawIntensity(42000.4), '42,000');
  });
});
