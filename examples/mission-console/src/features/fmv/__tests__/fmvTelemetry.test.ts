import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  attachLocalVideoListeners,
  getActiveFmvDuration,
  resolveFmvMediaElements,
  updateTelemetryDom,
} from '../fmvTelemetry.ts';
import { FMV_DURATION_SEC } from '#mission/shared/data/missionData';

describe('examples/mission-console fmv fmvTelemetry', () => {
  it('returns default FMV duration when local video is unavailable and exports telemetry helpers', () => {
    assert.equal(getActiveFmvDuration(false, null), FMV_DURATION_SEC);
    assert.equal(getActiveFmvDuration(true, null), FMV_DURATION_SEC);
    assert.equal(typeof updateTelemetryDom, 'function');
    assert.equal(typeof resolveFmvMediaElements, 'function');
    assert.equal(typeof attachLocalVideoListeners, 'function');
  });
});
