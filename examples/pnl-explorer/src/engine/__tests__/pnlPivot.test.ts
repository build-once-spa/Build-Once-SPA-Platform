import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generatePnlDatasets } from '../pnlDataset.ts';
import { buildFilteredSortedIndices, buildHierarchyPivot } from '../pnlPivot.ts';

describe('examples/pnl-explorer engine pnlPivot', () => {
  it('aggregates hierarchy desk rollup and sorts filtered indices', () => {
    const { columnar } = generatePnlDatasets(250);
    const pivot = buildHierarchyPivot(columnar);
    assert.equal(pivot.length, 12);

    const indices = buildFilteredSortedIndices(columnar, {
      region: 'APAC',
      assetClass: 'ALL',
      desk: 'ALL',
      searchQuery: '',
      sortKey: 'pnlUsd',
      sortDir: 'desc',
    });
    assert.ok(indices.length > 0 && indices.length < 250);
    const first = indices[0];
    const second = indices[1];
    if (first !== undefined && second !== undefined) {
      assert.ok((columnar.pnlUsd[first] ?? 0) >= (columnar.pnlUsd[second] ?? 0));
    }
  });
});
