import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ASSET_CLASS_LIST,
  DEFAULT_TICK_COUNT,
  REGION_LIST,
  SYNTHETIC_DESK_CATALOG,
  formatTradingMinute,
  generatePnlDatasets,
} from '../pnlDataset.ts';

describe('examples/pnl-explorer engine pnlDataset', () => {
  it('deterministically generates aligned object-row and columnar TypedArray datasets', () => {
    assert.equal(REGION_LIST.length, 3);
    assert.equal(ASSET_CLASS_LIST.length, 4);
    assert.equal(DEFAULT_TICK_COUNT, 50_000);
    assert.equal(SYNTHETIC_DESK_CATALOG.length, 12);
    assert.equal(formatTradingMinute(0), '08:00');
    assert.equal(formatTradingMinute(90), '09:30');

    const bundle = generatePnlDatasets(200);
    assert.equal(bundle.rows.length, 200);
    assert.equal(bundle.columnar.length, 200);
    assert.equal(bundle.rows[0]?.tickId, bundle.columnar.tickId[0]);
  });
});
