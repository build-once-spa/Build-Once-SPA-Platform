import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PHANTOM_SIZE,
  generateSheppLoganPhantom,
  mapIntensityToRgb,
} from '../sheppLogan.ts';

describe('examples/bio-imaging sheppLogan', () => {
  it('generates 16-bit Shepp-Logan phantom slices and maps intensity to RGB LUTs', () => {
    assert.equal(PHANTOM_SIZE, 256);
    const phantom = generateSheppLoganPhantom(0.5, 64);
    assert.equal(phantom.length, 64 * 64);
    assert.ok(phantom.some((v) => v > 0));

    const gray = mapIntensityToRgb(0.5, 'grayscale');
    assert.equal(gray[0], gray[1]);
    assert.equal(gray[1], gray[2]);
    const thermal = mapIntensityToRgb(0.8, 'thermal');
    assert.ok(thermal[0] >= thermal[2]);
  });
});
