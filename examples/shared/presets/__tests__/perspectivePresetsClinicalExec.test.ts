import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLINICAL_EXEC_PERSPECTIVES } from '../perspectivePresetsClinicalExec.ts';

describe('examples/shared perspectivePresetsClinicalExec', () => {
  it('provides executive and academic clinical perspective tabs', () => {
    assert.deepEqual(
      CLINICAL_EXEC_PERSPECTIVES.map((tab) => tab.id),
      ['cto', 'founder-ceo', 'academic-researcher'],
    );
  });
});
