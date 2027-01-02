import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CONTEXT_BUNDLE_ERROR_REGISTRY, ContextBundleError } from '../contextBundleErrors.ts';

describe('contextBundleErrors', () => {
  it('freezes CONTEXT_BUNDLE_ERROR_REGISTRY and binds ContextBundleError descriptors', () => {
    assert.equal(Object.isFrozen(CONTEXT_BUNDLE_ERROR_REGISTRY), true);
    for (const [key, descriptor] of Object.entries(CONTEXT_BUNDLE_ERROR_REGISTRY)) {
      assert.equal(Object.isFrozen(descriptor), true);
      assert.equal(descriptor.code, key);
    }

    const err = new ContextBundleError('unsafe-output', 'dist/out.md');
    assert.equal(err.code, 'unsafe-output');
    assert.equal(err.path, 'dist/out.md');
    assert.equal(err.descriptor, CONTEXT_BUNDLE_ERROR_REGISTRY['unsafe-output']);
    assert.equal(err.message, CONTEXT_BUNDLE_ERROR_REGISTRY['unsafe-output'].defaultMessage);
  });
});
