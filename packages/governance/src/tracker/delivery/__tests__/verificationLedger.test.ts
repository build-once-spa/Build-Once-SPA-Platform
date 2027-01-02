import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  evaluateVerificationFloor,
  isVerificationFloor,
  isVerificationStage,
  isVerificationTier,
  requiredTiersForFloor,
  upsertVerificationRecord,
} from '../verificationLedger.ts';

describe('verificationLedger', () => {
  it('validates tier/floor/stage guards and evaluates QA > dev > agentic trust dominance', () => {
    assert.equal(isVerificationTier('qa'), true);
    assert.equal(isVerificationTier('other'), false);
    assert.equal(isVerificationFloor('dev'), true);
    assert.equal(isVerificationStage('post-prod'), true);
    assert.deepEqual(requiredTiersForFloor('qa'), ['agentic', 'dev', 'qa']);

    let ledger = upsertVerificationRecord({ entries: [] }, {
      stage: 'post-prod', tier: 'agentic', status: 'pass', commitSha: 's1', verifier: 'ci', recordedAt: '2026-01-01',
    });
    ledger = upsertVerificationRecord(ledger, {
      stage: 'post-prod', tier: 'qa', status: 'pass', commitSha: 's1', verifier: 'qa-eng', recordedAt: '2026-01-02',
    });

    const devFloor = evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 's1',
      floor: 'dev',
    });
    assert.equal(devFloor.satisfied, true);

    const qaFloor = evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 's1',
      floor: 'qa',
    });
    assert.equal(qaFloor.satisfied, false);
    assert.deepEqual(qaFloor.missingTiers, ['dev']);
  });
});
