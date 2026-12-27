import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SLICE_FRAG_SRC,
  SLICE_VERT_SRC,
  lutToInt,
  packUint16ToRgba,
} from '../webglSliceShaders.ts';

describe('examples/bio-imaging viewers webglSliceShaders', () => {
  it('maps LUT names to shader uniforms and packs 16-bit pixels into RGBA bytes', () => {
    assert.ok(SLICE_VERT_SRC.includes('a_pos'));
    assert.ok(SLICE_FRAG_SRC.includes('sampleWin'));
    assert.equal(lutToInt('grayscale'), 0);
    assert.equal(lutToInt('viridis'), 1);
    assert.equal(lutToInt('thermal'), 2);
    assert.equal(lutToInt('sobel'), 3);

    const packed = packUint16ToRgba(new Uint16Array([0x1234]));
    assert.deepEqual(Array.from(packed), [0x12, 0x34, 0, 255]);
  });
});
