import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDefaultSliceSettings } from '#bio/app/bioAppHelpers';
import { mountMedicalSliceViewer } from '../webglSliceViewer.ts';

describe('examples/bio-imaging viewers webglSliceViewer', () => {
  it('returns safe canvas-2d no-op handle when canvas is null', () => {
    const handle = mountMedicalSliceViewer(null, new Uint16Array(16), createDefaultSliceSettings());
    assert.equal(handle.backend, 'canvas-2d');
    handle.update(new Uint16Array(16), createDefaultSliceSettings());
    handle.dispose();
  });
});
