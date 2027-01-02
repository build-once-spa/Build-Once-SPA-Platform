import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_READ_CODE_PROFILES } from '../defaultReadCodeProfiles.ts';

describe('defaultReadCodeProfiles', () => {
  it('requires Zone 1 human approval across read, docs, and code profiles', () => {
    assert.equal(DEFAULT_READ_CODE_PROFILES['read-only-audit'].zone1HumanApprovalRequired, true);
    assert.equal(DEFAULT_READ_CODE_PROFILES['docs-only'].zone1HumanApprovalRequired, true);
    assert.equal(DEFAULT_READ_CODE_PROFILES['code-and-unit-test'].zone1HumanApprovalRequired, true);
  });
});
