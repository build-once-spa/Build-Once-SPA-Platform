import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindMissionHudController } from '../missionHudController.ts';

describe('examples/mission-console fmv missionHudController', () => {
  it('exports bindMissionHudController HUD wiring helper', () => {
    assert.equal(typeof bindMissionHudController, 'function');
  });
});
