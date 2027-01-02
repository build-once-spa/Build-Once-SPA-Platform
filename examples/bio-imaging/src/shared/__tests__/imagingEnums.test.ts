import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COLORMAP_LUTS,
  MUTATION_KINDS,
  isColormapLut,
  isMutationKind,
} from '../imagingEnums.ts';

describe('imagingEnums', () => {
  it('freezes COLORMAP_LUTS and MUTATION_KINDS', () => {
    assert.equal(Object.isFrozen(COLORMAP_LUTS), true);
    assert.equal(Object.isFrozen(MUTATION_KINDS), true);
  });

  it('validates LUT and mutation strings via isColormapLut and isMutationKind', () => {
    assert.equal(isColormapLut('viridis'), true);
    assert.equal(isColormapLut('plasma'), false);
    assert.equal(isMutationKind('nonsense'), true);
    assert.equal(isMutationKind('frameshift'), false);
  });
});
