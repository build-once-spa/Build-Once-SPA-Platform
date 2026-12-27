import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { drawIntradayPnlChart, prepareHiDpiCanvas } from '../pnlCharts.ts';

describe('examples/pnl-explorer pnlCharts', () => {
  it('exits safely on null canvas or insufficient series points', () => {
    assert.doesNotThrow(() => drawIntradayPnlChart(null, []));
    assert.equal(typeof prepareHiDpiCanvas, 'function');
  });
});
