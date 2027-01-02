import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BIO_EXEC_PERSPECTIVES } from '../perspectivePresetsBioExec.ts';

describe('examples/shared perspectivePresetsBioExec', () => {
  it('provides executive and academic bio-imaging perspective tabs', () => {
    assert.deepEqual(
      BIO_EXEC_PERSPECTIVES.map((tab) => tab.id),
      ['cto', 'founder-ceo', 'academic-researcher'],
    );
  });
});
