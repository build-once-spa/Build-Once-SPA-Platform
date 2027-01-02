import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_PNL_EXPLORER_LABELS,
  PNL_EXPLORER_LABEL_KEY,
  isPnlExplorerLabelKey,
  resolvePnlExplorerLabel,
} from '../pnlCopy.ts';

describe('pnlCopy', () => {
  it('provides frozen English defaults for every PnlExplorerLabelKey', () => {
    assert.equal(Object.isFrozen(PNL_EXPLORER_LABEL_KEY), true);
    assert.equal(Object.isFrozen(DEFAULT_PNL_EXPLORER_LABELS), true);
    for (const key of Object.values(PNL_EXPLORER_LABEL_KEY)) {
      assert.equal(isPnlExplorerLabelKey(key), true);
      assert.ok(DEFAULT_PNL_EXPLORER_LABELS[key].length > 0);
      assert.equal(resolvePnlExplorerLabel(key), DEFAULT_PNL_EXPLORER_LABELS[key]);
    }
  });

  it('supports optional translator overrides and rejects unknown keys', () => {
    assert.equal(isPnlExplorerLabelKey('pnl.unknown'), false);
    const translated = resolvePnlExplorerLabel(PNL_EXPLORER_LABEL_KEY.COL_TICK, (k) => `de:${k}`);
    assert.equal(translated, `de:${PNL_EXPLORER_LABEL_KEY.COL_TICK}`);
  });
});
