import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CI_COMPLETENESS_VALIDATOR_ID } from '#config/defaults/ciCompletenessCliDefaults.ts';
import { GOVERNANCE_GUARD_VALIDATORS } from '../validatorInventoryGovernance.ts';

describe('validators/validatorInventoryGovernance', () => {
  it('registers ci-completeness and governance guard validators deterministically', () => {
    assert.ok(GOVERNANCE_GUARD_VALIDATORS.length >= 4);
    assert.ok(GOVERNANCE_GUARD_VALIDATORS.every((v) => v.deterministic === true));
    assert.ok(GOVERNANCE_GUARD_VALIDATORS.some((v) => v.id === CI_COMPLETENESS_VALIDATOR_ID));
  });
});
