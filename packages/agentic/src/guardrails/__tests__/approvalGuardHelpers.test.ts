import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildGuardResult, inferGuardAction, isGuardInput } from '../approvalGuardHelpers.ts';

describe('approvalGuardHelpers', () => {
  it('infers guard actions, validates payloads, and builds audit results', () => {
    assert.equal(inferGuardAction('read_file'), 'read');
    assert.equal(inferGuardAction('run_command'), 'execute');
    assert.equal(isGuardInput({ toolName: 'edit_file' }), true);
    assert.equal(isGuardInput(null), false);

    const res = buildGuardResult(false, 'APPROVAL_REQUIRED', 'Approval needed', {
      malformedPayload: false,
      promptIntent: 'unknown',
      toolName: 'edit_file',
      action: 'edit',
      targetPaths: ['a.ts'],
      protectedCategories: [],
      approver: null,
      timestamp: '2026-01-01T00:00:00.000Z',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.proposedPreview?.paths[0], 'a.ts');
  });
});
