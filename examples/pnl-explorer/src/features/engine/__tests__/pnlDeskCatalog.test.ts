import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SYNTHETIC_DESK_CATALOG } from '../pnlDeskCatalog.ts';

describe('examples/pnl-explorer pnlDeskCatalog', () => {
  it('exposes frozen deterministic desks across all 3 regions and 4 asset classes', () => {
    assert.equal(SYNTHETIC_DESK_CATALOG.length, 12);
    assert.ok(Object.isFrozen(SYNTHETIC_DESK_CATALOG));
    assert.equal(SYNTHETIC_DESK_CATALOG[0]?.name, 'NY-UST-Rates');
  });
});
