import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ENCLAVE_PROFILES,
  FMV_DURATION_SEC,
  FMV_FPS,
  computeDefenseRoi,
  computeTelemetryAtTime,
} from '../missionData.ts';

describe('examples/mission-console missionData', () => {
  it('computes defense rebuild ROI and deterministic telemetry frames', () => {
    assert.ok(ENCLAVE_PROFILES.length >= 4);
    assert.equal(FMV_DURATION_SEC, 120);
    assert.equal(FMV_FPS, 24);

    const roi = computeDefenseRoi(4, 8);
    assert.equal(roi.avoidedRebuildsYr, 288);
    assert.ok(roi.savedDollarsYr > 0);

    const tel = computeTelemetryAtTime(2);
    assert.equal(tel.frameNum, 48);
    assert.ok(tel.altitudeFt > 28000);
  });
});
