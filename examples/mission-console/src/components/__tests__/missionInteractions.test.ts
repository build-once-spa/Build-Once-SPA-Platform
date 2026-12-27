import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MISSION_ICONS,
  bindMissionDrawerAndEscape,
  bindMissionRovingTablists,
} from '../missionInteractions.ts';

describe('examples/mission-console missionInteractions', () => {
  it('exports monochrome chrome SVG icons and keyboard/drawer binders', () => {
    assert.ok(MISSION_ICONS['layers']?.includes('<svg'));
    assert.ok(MISSION_ICONS['play']?.includes('<svg'));
    assert.equal(typeof bindMissionRovingTablists, 'function');
    assert.equal(typeof bindMissionDrawerAndEscape, 'function');
  });
});
