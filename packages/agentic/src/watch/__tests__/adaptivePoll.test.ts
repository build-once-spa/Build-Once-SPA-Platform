import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ADAPTIVE_POLL_CONFIG,
  computeAdaptivePollDelayMs,
  isFailedCheckBucket,
  isPendingCheckBucket,
  resolveAdaptivePollConfig,
} from '../adaptivePoll.ts';

describe('agentic watch adaptivePoll', () => {
  it('tightens delay when elapsed time or pending threshold is reached and classifies buckets', () => {
    const cfg = resolveAdaptivePollConfig({ initialDelayMs: 9000, maxPolls: -1 });
    assert.equal(cfg.initialDelayMs, 9000);
    assert.equal(cfg.maxPolls, DEFAULT_ADAPTIVE_POLL_CONFIG.maxPolls);

    assert.equal(computeAdaptivePollDelayMs(1000, 5), 8000);
    assert.equal(computeAdaptivePollDelayMs(1000, 2), 2000);
    assert.equal(computeAdaptivePollDelayMs(35_000, 5), 2000);

    assert.equal(isPendingCheckBucket('IN_PROGRESS'), true);
    assert.equal(isPendingCheckBucket('pass'), false);
    assert.equal(isFailedCheckBucket('CANCEL'), true);
    assert.equal(isFailedCheckBucket('pass'), false);
  });
});
