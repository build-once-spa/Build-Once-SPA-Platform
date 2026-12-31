import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  UI_VERSION_SURFACE_MARKER,
  UI_VERSION_SURFACE_MODE,
  isUiVersionSurfaceMarker,
  isUiVersionSurfaceMode,
} from '../enums.ts';

describe('lint/uiVersionSurface/enums', () => {
  it('freezes mode and marker enums and validates runtime guards', () => {
    assert.equal(Object.isFrozen(UI_VERSION_SURFACE_MODE), true);
    assert.equal(Object.isFrozen(UI_VERSION_SURFACE_MARKER), true);
    assert.equal(isUiVersionSurfaceMode(UI_VERSION_SURFACE_MODE.WARN), true);
    assert.equal(isUiVersionSurfaceMode('bogus'), false);
    assert.equal(isUiVersionSurfaceMarker(UI_VERSION_SURFACE_MARKER.DATA_BUILD_VERSION), true);
    assert.equal(isUiVersionSurfaceMarker('bogus'), false);
  });
});
