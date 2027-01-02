import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UI_GATE_ERROR_REGISTRY, UiGateError } from '../uiGateErrors.ts';

describe('uiGateErrors', () => {
  it('freezes UI_GATE_ERROR_REGISTRY and binds UiGateError descriptors', () => {
    assert.equal(Object.isFrozen(UI_GATE_ERROR_REGISTRY), true);
    for (const [key, descriptor] of Object.entries(UI_GATE_ERROR_REGISTRY)) {
      assert.equal(Object.isFrozen(descriptor), true);
      assert.equal(descriptor.code, key);
    }

    const err = new UiGateError('TIER4_CONTRAST_FAILED', 'sample ratio 2.1<4.5');
    assert.equal(err.code, 'TIER4_CONTRAST_FAILED');
    assert.equal(err.descriptor, UI_GATE_ERROR_REGISTRY.TIER4_CONTRAST_FAILED);
    assert.equal(err.message, 'TIER4_CONTRAST_FAILED: sample ratio 2.1<4.5');
  });
});
