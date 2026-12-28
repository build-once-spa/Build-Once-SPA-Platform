import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluatePreEditApproval } from '../approvalGuard.ts';

describe('guardrails approvalGuard unit', () => {
  it('fails open only on malformed payloads and denies unapproved writes', () => {
    const malformed = evaluatePreEditApproval(null);
    assert.equal(malformed.allowed, true);
    assert.equal(malformed.code, 'MALFORMED_PAYLOAD_FAIL_OPEN');

    const denied = evaluatePreEditApproval({ toolName: 'write_file', targetPaths: ['HANDOFF.md'] });
    assert.equal(denied.allowed, false);
    assert.equal(denied.code, 'APPROVAL_REQUIRED');
    assert.equal(denied.protectedOutOfGit, true);
  });
});
