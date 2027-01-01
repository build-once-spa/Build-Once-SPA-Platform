import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OVERLAY_LAYER_SOURCE, isOverlayLayerSource } from '../overlayEnums.ts';

describe('@build-once-spa/deploy-cli overlayEnums', () => {
  it('freezes OVERLAY_LAYER_SOURCE and validates values with isOverlayLayerSource', () => {
    assert.equal(Object.isFrozen(OVERLAY_LAYER_SOURCE), true);
    assert.equal(isOverlayLayerSource(OVERLAY_LAYER_SOURCE.CHANNEL), true);
    assert.equal(isOverlayLayerSource('global'), false);
  });
});
