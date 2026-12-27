import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FRAG_HELIX,
  VERT_HELIX,
  buildHelixSegments,
} from '../helixGeometry.ts';

describe('examples/bio-imaging viewers helixGeometry', () => {
  it('exports GLSL shaders and builds 3D base-pair rungs with highlighted mutation codon', () => {
    assert.ok(VERT_HELIX.includes('u_yaw'));
    assert.ok(FRAG_HELIX.includes('gl_FragColor'));
    const segs = buildHelixSegments('ATGTTTGGTTAA', 1);
    assert.ok(segs.length >= 12);
    assert.equal(segs.some((s) => s.glow), true);
  });
});
