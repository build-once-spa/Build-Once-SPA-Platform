import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ewma, percentile, quantile } from '@build-once-spa/math/stats';

describe('@build-once-spa/math/statsSeries', () => {
  it('computes EWMA, quantiles, and percentiles cleanly', () => {
    assert.equal(ewma(100, 200, 0.25), 125);
    assert.equal(ewma(100, Number.NaN, 0.5), 100);
    assert.equal(ewma(Number.NaN, 42, 0.5), 42);

    assert.equal(quantile([], 0.5), 0);
    assert.equal(quantile([40, 10, 30, 20], 0.5), 25);
    assert.equal(percentile([10, 20, 30, 40, 50], 95), 48);
  });
});
