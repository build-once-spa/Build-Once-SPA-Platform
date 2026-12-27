import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MISSION_BASE_STYLES } from '../missionBaseStyles.ts';

describe('examples/mission-console shared/styles missionBaseStyles', () => {
  it('defines obsidian mission base tokens and layout rules', () => {
    assert.ok(MISSION_BASE_STYLES.includes('--bg: #090a0f'));
    assert.ok(MISSION_BASE_STYLES.includes('--accent: #d4a843'));
  });
});
