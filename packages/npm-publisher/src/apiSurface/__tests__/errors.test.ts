import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { API_SURFACE_SCHEMA_VERSION, ApiSurfaceError } from '../errors.ts';

describe('apiSurface errors', () => {
  it('exposes schema version and typed ApiSurfaceError metadata', () => {
    assert.equal(API_SURFACE_SCHEMA_VERSION, '1.0.0');
    const err = new ApiSurfaceError('INVALID_SEMVER_VERSION', 'Bad version', { version: 'x' });
    assert.equal(err.name, 'ApiSurfaceError');
    assert.equal(err.code, 'INVALID_SEMVER_VERSION');
    assert.deepEqual(err.details, { version: 'x' });
  });
});
