import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFENSE_EXEC_PERSPECTIVES } from '../perspectivePresetsDefenseExec.ts';

describe('examples/shared perspectivePresetsDefenseExec', () => {
  it('provides executive and academic defense perspective tabs', () => {
    assert.deepEqual(
      DEFENSE_EXEC_PERSPECTIVES.map((tab) => tab.id),
      ['cto', 'founder-ceo', 'academic-researcher'],
    );
  });
});
