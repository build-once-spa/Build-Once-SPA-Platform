import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveMissionLabel } from '../missionCopy.ts';

describe('missionCopy', () => {
  it('resolves default Mission Console labels and supports translator overrides', () => {
    assert.equal(resolveMissionLabel('mission.roiSectionAria'), 'Defense Before vs After Cost Breakdown');
    assert.equal(resolveMissionLabel('mission.inspectEnclaveBtn', () => 'Inspect'), 'Inspect');
  });
});
