import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ABAC_PRINCIPALS,
  formatIamLeadingKeysPolicy,
  getPrincipalByIndex,
} from '../abacPrincipals.ts';

describe('examples/clinical-portal abacPrincipals', () => {
  it('exposes principal profiles, index lookup fallback, and IAM condition snippets', () => {
    assert.ok(ABAC_PRINCIPALS.length >= 5);
    assert.equal(getPrincipalByIndex(0).id, 'super-admin');
    assert.equal(getPrincipalByIndex(999).id, 'super-admin');

    const northAdmin = ABAC_PRINCIPALS.find((p) => p.id === 'north-admin');
    const unauth = ABAC_PRINCIPALS.find((p) => p.id === 'pr-unauth');
    assert.ok(northAdmin && unauth);

    const policy = formatIamLeadingKeysPolicy(northAdmin);
    assert.ok(policy.includes('kv:UpdateItem'));
    assert.ok(policy.includes('TENANT#hospital-north'));
    assert.ok(formatIamLeadingKeysPolicy(unauth).includes('HTTP 403'));
  });
});
