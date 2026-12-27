import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PNL_EXPLORER_STYLES } from '../pnlStyles.ts';

describe('examples/pnl-explorer shared/styles pnlStyles', () => {
  it('composes pnl base styles with shared display, dogfood, and light-theme styles', () => {
    assert.ok(PNL_EXPLORER_STYLES.includes('.vgrid-shell'));
    assert.ok(PNL_EXPLORER_STYLES.includes(':root[data-theme="light"]'));
  });
});
