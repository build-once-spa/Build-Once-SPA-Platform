import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateScopedApproval } from '../approvalValidation.ts';

describe('approvalValidation', () => {
  it('rejects unapproved tokens and accepts matching scoped tokens', () => {
    const missing = validateScopedApproval(undefined, 'edit', ['src/a.ts'], undefined, 1_000);
    assert.equal(missing.ok, false);

    const valid = validateScopedApproval(
      {
        approved: true,
        approver: '@reviewer',
        approvedAt: '2026-01-01T00:00:00.000Z',
        scope: { actions: ['edit'], paths: ['./src/a.ts'] },
      },
      'edit',
      ['src/a.ts'],
      undefined,
      1_000,
    );
    assert.equal(valid.ok, true);
  });
});
