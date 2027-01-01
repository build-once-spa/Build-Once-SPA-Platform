import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PROVENANCE_MODE,
  REGISTRY_ACCESS,
  isProvenanceMode,
  isRegistryAccess,
} from '../registryEnums.ts';

describe('registryEnums', () => {
  it('freezes PROVENANCE_MODE and REGISTRY_ACCESS and validates members', () => {
    assert.equal(Object.isFrozen(PROVENANCE_MODE), true);
    assert.equal(Object.isFrozen(REGISTRY_ACCESS), true);
    for (const val of Object.values(PROVENANCE_MODE)) {
      assert.equal(isProvenanceMode(val), true);
    }
    for (const val of Object.values(REGISTRY_ACCESS)) {
      assert.equal(isRegistryAccess(val), true);
    }
    assert.equal(isProvenanceMode('invalid'), false);
    assert.equal(isRegistryAccess('invalid'), false);
  });
});
