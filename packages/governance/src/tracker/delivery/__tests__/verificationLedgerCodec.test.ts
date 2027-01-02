import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatVerificationBoardOption,
  parseVerificationLedgerComment,
  serializeVerificationLedgerComment,
} from '../verificationLedgerCodec.ts';

describe('verificationLedgerCodec', () => {
  it('round-trips ledger comments via embedded JSON and maps ProjectV2 Verification options', () => {
    const ledger = {
      entries: [
        {
          stage: 'post-prod' as const,
          tier: 'agentic' as const,
          status: 'pass' as const,
          commitSha: 's1',
          verifier: 'ci',
          recordedAt: '2026-12-27',
        },
        {
          stage: 'post-prod' as const,
          tier: 'dev' as const,
          status: 'pass' as const,
          commitSha: 's1',
          verifier: 'dev',
          recordedAt: '2026-12-27',
        },
      ],
    };
    const evalDev = {
      stage: 'post-prod' as const, commitSha: 's1', floor: 'dev' as const,
      requiredTiers: ['agentic' as const, 'dev' as const],
      passedTiers: ['agentic' as const, 'dev' as const],
      missingTiers: [], failedTiers: [], satisfied: true,
    };

    const md = serializeVerificationLedgerComment(ledger, evalDev);
    const parsed = parseVerificationLedgerComment(md);
    assert.equal(parsed.entries.length, 2);
    assert.deepEqual(parseVerificationLedgerComment('plain comment'), { entries: [] });

    assert.equal(formatVerificationBoardOption(evalDev), 'Agentic + Dev');
    assert.equal(formatVerificationBoardOption({ ...evalDev, failedTiers: ['dev'] }), 'Failed');
    assert.equal(formatVerificationBoardOption(undefined), 'None');
  });
});
