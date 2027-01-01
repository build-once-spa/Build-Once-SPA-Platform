import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { API_SURFACE_ERROR_CODE, isApiSurfaceErrorCode } from '../apiSurfaceEnums.ts';

describe('apiSurfaceEnums', () => {
  it('freezes API_SURFACE_ERROR_CODE and validates members', () => {
    assert.equal(Object.isFrozen(API_SURFACE_ERROR_CODE), true);
    for (const val of Object.values(API_SURFACE_ERROR_CODE)) {
      assert.equal(isApiSurfaceErrorCode(val), true);
    }
    assert.equal(isApiSurfaceErrorCode('INVALID'), false);
    assert.equal(isApiSurfaceErrorCode(null), false);
  });
});
