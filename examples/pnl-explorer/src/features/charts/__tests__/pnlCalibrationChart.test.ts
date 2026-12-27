import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { drawCalibrationChart } from '../pnlCalibrationChart.ts';

describe('examples/pnl-explorer pnlCalibrationChart', () => {
  it('exits safely when canvas is null or bins are empty', () => {
    assert.doesNotThrow(() => drawCalibrationChart(null, []));
  });
});
