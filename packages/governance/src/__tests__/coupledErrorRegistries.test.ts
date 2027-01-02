import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONTEXT_BUNDLE_ERROR_REGISTRY,
  ContextBundleError,
  SOPH_ATTRIBUTION_ERROR_CODE,
  SOPH_ATTRIBUTION_ERROR_REGISTRY,
  SophAttributionValidationError,
  UI_GATE_ERROR_REGISTRY,
  UiGateError,
  WAIVER_VALIDATION_ERROR_REGISTRY,
  createWaiverValidationError,
} from '../index.ts';

const assertFrozenRegistry = (registry: Record<string, { readonly code: string; readonly defaultMessage: string }>): void => {
  assert.equal(Object.isFrozen(registry), true);
  for (const [key, descriptor] of Object.entries(registry)) {
    assert.equal(Object.isFrozen(descriptor), true);
    assert.equal(descriptor.code, key);
    assert.ok(descriptor.defaultMessage.length > 0);
  }
};

describe('governance coupled error-code registries', () => {
  it('freezes all 4 descriptor registries and aligns keys with descriptor.code', () => {
    assertFrozenRegistry(CONTEXT_BUNDLE_ERROR_REGISTRY);
    assertFrozenRegistry(SOPH_ATTRIBUTION_ERROR_REGISTRY);
    assertFrozenRegistry(UI_GATE_ERROR_REGISTRY);
    assertFrozenRegistry(WAIVER_VALIDATION_ERROR_REGISTRY);
  });

  it('wires error constructors and builders to their coupled descriptor registries', () => {
    const bundleErr = new ContextBundleError('source-missing', 'missing.md');
    assert.equal(bundleErr.descriptor, CONTEXT_BUNDLE_ERROR_REGISTRY['source-missing']);
    assert.equal(bundleErr.message, CONTEXT_BUNDLE_ERROR_REGISTRY['source-missing'].defaultMessage);

    const sophErr = new SophAttributionValidationError('', SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG);
    assert.equal(sophErr.descriptor, SOPH_ATTRIBUTION_ERROR_REGISTRY.INVALID_CONFIG);
    assert.equal(sophErr.message, SOPH_ATTRIBUTION_ERROR_REGISTRY.INVALID_CONFIG.defaultMessage);

    const uiErr = new UiGateError('INVALID_COLOR_INPUT');
    assert.equal(uiErr.descriptor, UI_GATE_ERROR_REGISTRY.INVALID_COLOR_INPUT);
    assert.match(uiErr.message, /^INVALID_COLOR_INPUT: /);

    const waiverErr = createWaiverValidationError(2, 'EXPIRED', undefined, 'RFC-001');
    assert.equal(waiverErr.code, 'EXPIRED');
    assert.equal(waiverErr.ruleId, 'RFC-001');
    assert.equal(waiverErr.message, WAIVER_VALIDATION_ERROR_REGISTRY.EXPIRED.defaultMessage);
  });
});
