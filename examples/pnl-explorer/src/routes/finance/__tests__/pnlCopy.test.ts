import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_PNL_EXPLORER_LABELS,
  PNL_EXPLORER_LABEL_KEYS,
  isPnlExplorerLabelKey,
  resolvePnlExplorerLabel,
} from '../pnlCopy.ts';

describe('pnlCopy', () => {
  it('provides frozen English defaults for every PnlExplorerLabelKey', () => {
    assert.equal(Object.isFrozen(DEFAULT_PNL_EXPLORER_LABELS), true);
    for (const key of PNL_EXPLORER_LABEL_KEYS) {
      assert.equal(isPnlExplorerLabelKey(key), true);
      assert.ok(DEFAULT_PNL_EXPLORER_LABELS[key].length > 0);
      assert.equal(resolvePnlExplorerLabel(key), DEFAULT_PNL_EXPLORER_LABELS[key]);
    }
  });

  it('supports optional translator overrides and rejects unknown keys', () => {
    assert.equal(isPnlExplorerLabelKey('pnl.unknown'), false);
    const translated = resolvePnlExplorerLabel('pnl.colTick', (k) => `de:${k}`);
    assert.equal(translated, 'de:pnl.colTick');
  });
});
