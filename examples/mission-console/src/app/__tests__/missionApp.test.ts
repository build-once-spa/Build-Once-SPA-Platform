import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountMissionConsole } from '../missionApp.ts';

describe('examples/mission-console missionApp', () => {
  it('handles null root element safely without throwing', () => {
    assert.doesNotThrow(() => mountMissionConsole(null));
  });
});
