import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLINICAL_PERSPECTIVES } from '../perspectivePresetsClinical.ts';

describe('examples/shared perspectivePresetsClinical', () => {
  it('exposes 6 role perspectives using shared role labels', () => {
    assert.equal(CLINICAL_PERSPECTIVES.length, 6);
    assert.equal(CLINICAL_PERSPECTIVES[1]?.label, 'Staff Engineer');
  });
});
