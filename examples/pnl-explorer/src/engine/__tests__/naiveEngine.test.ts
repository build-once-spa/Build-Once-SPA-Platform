import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aggregateNaiveRows } from '../naiveEngine.ts';
import { generatePnlDatasets } from '../pnlDataset.ts';

describe('examples/pnl-explorer engine naiveEngine', () => {
  it('aggregates synthetic object rows with region and search filtering', () => {
    const { rows } = generatePnlDatasets(200);
    const all = aggregateNaiveRows(rows);
    assert.equal(all.matchedRows, 200);

    const emea = aggregateNaiveRows(rows, { region: 'EMEA' });
    assert.ok(emea.matchedRows > 0 && emea.matchedRows < 200);
    assert.equal(emea.regionPnlUsd[0], 0);
  });
});
