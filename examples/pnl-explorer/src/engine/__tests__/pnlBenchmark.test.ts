import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aggregateNaiveRows } from '../naiveEngine.ts';
import { CALIBRATION_BINS, INTRADAY_BUCKETS, runMeasuredBenchmark } from '../pnlBenchmark.ts';
import { generatePnlDatasets } from '../pnlDataset.ts';
import { aggregateColumnarStore } from '../pnlEngine.ts';

describe('examples/pnl-explorer engine pnlBenchmark', () => {
  it('measures naive vs columnar execution and proves numerical equivalence', () => {
    assert.equal(INTRADAY_BUCKETS, 24);
    assert.equal(CALIBRATION_BINS, 10);

    const { rows, columnar } = generatePnlDatasets(300);
    const result = runMeasuredBenchmark(rows, columnar, aggregateNaiveRows, aggregateColumnarStore, 1);
    assert.equal(result.rowCount, 300);
    assert.equal(result.equivalent, true);
    assert.ok(result.maxDeltaUsd < 1e-6);
  });
});
