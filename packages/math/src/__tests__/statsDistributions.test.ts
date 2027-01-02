import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sampleBeta, sampleGamma, sampleNormal } from '@build-once-spa/math/stats';

describe('@build-once-spa/math/statsDistributions', () => {
  it('samples Normal, Gamma, and Beta distributions deterministically', () => {
    const seq = [
      0.25,
      0.75,
      0.5,
      0.35,
      0.85,
      0.45,
    ];
    let idx = 0;
    const rng = (): number => seq[idx++ % seq.length] ?? 0.5;
    assert.ok(Number.isFinite(sampleNormal(rng, 10, 2)));
    assert.ok(sampleGamma(0.5, rng) > 0);
    assert.equal(sampleGamma(-1, rng), 1e-6);
    const betaDraw = sampleBeta(4, 2, rng);
    assert.ok(betaDraw >= 0 && betaDraw <= 1);
  });
});
