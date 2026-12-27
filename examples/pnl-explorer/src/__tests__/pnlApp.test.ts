import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountPnlExplorer } from '../pnlApp.ts';

describe('examples/pnl-explorer pnlApp', () => {
  it('returns safely when root element is null', () => {
    assert.doesNotThrow(() => mountPnlExplorer(null));
  });
});
