import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';

describe('GOVERNANCE_DEFAULTS', () => {
  it('exposes frozen canonical mode and unknown fallback defaults', () => {
    assert.equal(Object.isFrozen(GOVERNANCE_DEFAULTS), true);
    assert.equal(GOVERNANCE_DEFAULTS.defaultMode, 'warn');
    assert.equal(GOVERNANCE_DEFAULTS.unknownValue, 'unknown');
  });
});
