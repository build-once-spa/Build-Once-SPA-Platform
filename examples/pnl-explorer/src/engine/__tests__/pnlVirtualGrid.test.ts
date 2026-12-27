import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VIRTUAL_OVERSCAN_ROWS,
  VIRTUAL_ROW_HEIGHT_PX,
  bindVirtualGridScroll,
  paintVirtualGridSlice,
} from '../pnlVirtualGrid.ts';

describe('examples/pnl-explorer engine pnlVirtualGrid', () => {
  it('exports virtual geometry constants and binds safely to null elements', () => {
    assert.equal(VIRTUAL_ROW_HEIGHT_PX, 34);
    assert.equal(VIRTUAL_OVERSCAN_ROWS, 8);
    assert.equal(typeof paintVirtualGridSlice, 'function');

    const ctrl = bindVirtualGridScroll(
      null,
      null,
      null,
      null,
      {
        length: 0,
        tickId: new Int32Array(0),
        regionCode: new Uint8Array(0),
        assetCode: new Uint8Array(0),
        deskCode: new Uint8Array(0),
        minuteSlot: new Uint16Array(0),
        notionalM: new Float64Array(0),
        pnlUsd: new Float64Array(0),
        forecastProb: new Float32Array(0),
        realized: new Uint8Array(0),
        byteLength: 0,
        desks: [],
      },
      () => new Int32Array(0),
    );
    assert.equal(ctrl.repaint().mountedCount, 0);
    assert.doesNotThrow(() => ctrl.dispose());
  });
});
