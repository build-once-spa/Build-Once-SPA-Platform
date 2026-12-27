import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DISPLAY_LAYOUT_MATRIX,
  DISPLAY_SCALE_MAX_WIDTH,
  DISPLAY_SCALE_MIN_WIDTH,
  isDisplayLayoutMode,
} from '../matrixSpec.ts';

describe('examples/shared displayMatrix matrixSpec', () => {
  it('exposes layout mode contracts and validates layout mode keys', () => {
    assert.equal(DISPLAY_SCALE_MIN_WIDTH, 320);
    assert.equal(DISPLAY_SCALE_MAX_WIDTH, 1920);
    assert.equal(DISPLAY_LAYOUT_MATRIX['mobile-compact'].gridColumns, 1);
    assert.equal(isDisplayLayoutMode('desktop-standard'), true);
    assert.equal(isDisplayLayoutMode('invalid-mode'), false);
  });
});
