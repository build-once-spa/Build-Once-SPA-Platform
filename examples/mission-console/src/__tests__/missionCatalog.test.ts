import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFENSE_COST_ROWS, FMV_SOURCE_TABS } from '../missionCatalog.ts';

describe('examples/mission-console missionCatalog', () => {
  it('defines offline EO/IR/local FMV tabs and defense ROI comparison rows', () => {
    assert.equal(FMV_SOURCE_TABS.length, 3);
    assert.ok(FMV_SOURCE_TABS.some((t) => t.id === 'flir-thermal'));
    assert.ok(DEFENSE_COST_ROWS.length >= 4);
  });
});
