import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFENSE_PERSPECTIVES } from '../perspectivePresetsDefense.ts';

describe('examples/shared perspectivePresetsDefense', () => {
  it('exposes 6 role perspectives using shared role labels', () => {
    assert.equal(DEFENSE_PERSPECTIVES.length, 6);
    assert.equal(DEFENSE_PERSPECTIVES[2]?.label, 'EM / PM');
  });
});
