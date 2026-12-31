import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runQualify } from '../qualifyRunner.ts';
import { DEFAULT_QUALIFY_THRESHOLDS, QUALIFY_VIEWPORTS } from '../qualifyDefaults.ts';

describe('qualifyRunner', () => {
  it('exports runQualify and default presets cleanly', () => {
    assert.equal(typeof runQualify, 'function');
    assert.equal(DEFAULT_QUALIFY_THRESHOLDS.maxCls, 0.05);
    assert.equal(DEFAULT_QUALIFY_THRESHOLDS.maxInputFeedbackMs, 100);
    assert.equal(QUALIFY_VIEWPORTS.mobile.minTargetPx, 44);
  });
});
