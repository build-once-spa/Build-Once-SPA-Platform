import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { estimateTranscriptUsage, resolveModelTierRate } from '../estimator.ts';

describe('budget/estimator (#422)', () => {
  it('resolves model-tier USD rates and uses transcriptBytes / 4 fallback when telemetry is omitted', () => {
    assert.deepEqual(resolveModelTierRate('flash'), { modelTier: 'flash', perMillionTokens: 0.35 });
    assert.deepEqual(resolveModelTierRate('standard'), { modelTier: 'standard', perMillionTokens: 3.0 });
    assert.deepEqual(resolveModelTierRate('frontier'), { modelTier: 'frontier', perMillionTokens: 15.0 });
    assert.deepEqual(resolveModelTierRate('unknown-tier'), { modelTier: 'unknown-tier', perMillionTokens: 3.0 });

    const est = estimateTranscriptUsage({ transcriptBytes: 4000, modelTier: 'standard' });
    assert.equal(est.tokenSource, 'transcript-bytes');
    assert.equal(est.usdSource, 'rate-estimated');
    assert.equal(est.tokens, 1000);
    assert.equal(est.usd, 0.003);
  });

  it('prefers explicit token and USD telemetry when provided and rejects negative inputs', () => {
    const est = estimateTranscriptUsage({ totalTokens: 50000, perMillionTokens: 2.0 });
    assert.equal(est.tokenSource, 'telemetry');
    assert.equal(est.usdSource, 'rate-estimated');
    assert.equal(est.tokens, 50000);
    assert.equal(est.usd, 0.1);

    const splitEst = estimateTranscriptUsage({ inputTokens: 1000, outputTokens: 500, usd: 0.02 });
    assert.equal(splitEst.tokenSource, 'telemetry');
    assert.equal(splitEst.usdSource, 'telemetry');
    assert.equal(splitEst.tokens, 1500);
    assert.equal(splitEst.usd, 0.02);

    assert.throws(() => estimateTranscriptUsage({ transcriptBytes: -1 }), /non-negative finite/);
    assert.throws(() => resolveModelTierRate('standard', -0.5), /non-negative finite/);
  });
});
