import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTieredLedgerActive, resolveVerificationLedgerUpdate } from '../ledgerSync.ts';

describe('ledgerSync', () => {
  it('activates tiered ledger only when tier/stage/verifier/non-agentic floor is present', () => {
    assert.equal(isTieredLedgerActive('pr-merged', { verificationTier: 'qa' }), false);
    assert.equal(isTieredLedgerActive('live-verified', {}), false);
    assert.equal(isTieredLedgerActive('live-verified', { verificationTier: 'dev' }), true);
    assert.equal(isTieredLedgerActive('verification-failed', { verificationFloor: 'qa' }), true);
  });

  it('merges prior ledger comment entries and computes updated floor evaluation', async () => {
    const first = await resolveVerificationLedgerUpdate(
      'live-verified',
      { verificationTier: 'agentic', verificationFloor: 'dev', commitSha: 'sha1' },
      async () => [],
      '2026-12-27T00:00:00Z',
    );
    assert.equal(first.evaluation.satisfied, false);

    const second = await resolveVerificationLedgerUpdate(
      'live-verified',
      { verificationTier: 'dev', verificationFloor: 'dev', commitSha: 'sha1' },
      async () => [{ id: '99', body: first.commentBody }],
      '2026-12-27T00:01:00Z',
    );
    assert.equal(second.existingCommentId, '99');
    assert.equal(second.evaluation.satisfied, true);
  });
});
