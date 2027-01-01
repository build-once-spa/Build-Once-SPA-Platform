import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FINANCE_PERSPECTIVES } from '../perspectivePresetsFinance.ts';

describe('examples/shared perspectivePresetsFinance', () => {
  it('exposes 6 role perspectives using shared role labels', () => {
    assert.equal(FINANCE_PERSPECTIVES.length, 6);
    assert.equal(FINANCE_PERSPECTIVES[3]?.label, 'CTO');
  });
});
