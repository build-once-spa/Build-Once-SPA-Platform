import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MISSION_SHELL_LABELS,
  MISSION_SHELL_LABEL_KEY,
  isMissionShellLabelKey,
  resolveMissionShellLabel,
} from '../missionCopy.ts';

describe('examples/mission-console missionCopy', () => {
  it('validates all mission shell keys and resolves defaults or translator overrides', () => {
    assert.equal(Object.isFrozen(MISSION_SHELL_LABEL_KEY), true);
    assert.equal(Object.isFrozen(DEFAULT_MISSION_SHELL_LABELS), true);
    for (const key of Object.values(MISSION_SHELL_LABEL_KEY)) {
      assert.equal(isMissionShellLabelKey(key), true);
      assert.ok(DEFAULT_MISSION_SHELL_LABELS[key].length > 0);
      assert.equal(resolveMissionShellLabel(key), DEFAULT_MISSION_SHELL_LABELS[key]);
      assert.equal(resolveMissionShellLabel(key, (k) => `de:${k}`), `de:${key}`);
    }

    assert.equal(isMissionShellLabelKey('mission.unknown'), false);
  });
});
