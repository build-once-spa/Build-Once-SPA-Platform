import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BIO_PERSPECTIVES } from '../perspectivePresetsBio.ts';

describe('examples/shared perspectivePresetsBio', () => {
  it('exposes 6 role perspectives using shared role labels', () => {
    assert.equal(BIO_PERSPECTIVES.length, 6);
    assert.equal(BIO_PERSPECTIVES[0]?.label, 'Product Designer');
  });
});
