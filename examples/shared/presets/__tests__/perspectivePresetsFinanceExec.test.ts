import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FINANCE_EXEC_PERSPECTIVES } from '../perspectivePresetsFinanceExec.ts';

describe('examples/shared perspectivePresetsFinanceExec', () => {
  it('provides executive and academic finance perspective tabs', () => {
    assert.deepEqual(
      FINANCE_EXEC_PERSPECTIVES.map((tab) => tab.id),
      ['cto', 'founder-ceo', 'academic-researcher'],
    );
  });
});
