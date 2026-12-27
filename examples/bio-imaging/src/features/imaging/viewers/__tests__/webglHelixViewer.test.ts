import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mountDnaHelixViewer } from '../webglHelixViewer.ts';

describe('examples/bio-imaging viewers webglHelixViewer', () => {
  it('returns safe canvas-2d no-op handle when canvas is null', () => {
    const handle = mountDnaHelixViewer(null, 'ATGGCT', 0);
    assert.equal(handle.backend, 'canvas-2d');
    handle.setSequence('ATGGCC', 1);
    handle.dispose();
  });
});
