import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PnlFilterState } from '#pnl/shared/types';
import { aggregateNaiveRows } from '../naiveEngine.ts';
import { generatePnlDatasets } from '../pnlDataset.ts';
import { aggregateColumnarStore, runLivePnlBenchmark } from '../pnlEngine.ts';

describe('examples/pnl-explorer engine pnlEngine', () => {
  it('matches naive aggregation numerically on filtered columnar scans', () => {
    const { rows, columnar } = generatePnlDatasets(250);
    const filter: Partial<PnlFilterState> = { region: 'Americas', assetClass: 'ALL' };
    const col = aggregateColumnarStore(columnar, filter);
    const naive = aggregateNaiveRows(rows, filter);
    assert.equal(col.matchedRows, naive.matchedRows);
    assert.ok(Math.abs(col.totalPnlUsd - naive.totalPnlUsd) < 1e-6);

    const bench = runLivePnlBenchmark(rows, columnar, 1);
    assert.equal(bench.equivalent, true);
  });
});
