import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DETERMINISTIC_VALIDATORS_INVENTORY, listDeterministicValidators } from '../validatorInventory.ts';

describe('validators/validatorInventory', () => {
  it('exposes unique deterministic validator entries and filters by category', () => {
    assert.ok(DETERMINISTIC_VALIDATORS_INVENTORY.length >= 10);
    const ids = DETERMINISTIC_VALIDATORS_INVENTORY.map((v) => v.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(DETERMINISTIC_VALIDATORS_INVENTORY.every((v) => v.deterministic === true));

    const security = listDeterministicValidators('security-privacy');
    assert.equal(security.length, 1);
    assert.equal(security[0]?.exportName, 'runPublishSafetyAudit');

    const browser = listDeterministicValidators('browser-ui');
    assert.equal(browser[0]?.exportName, 'probeBoxContainment');
  });
});
