import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindRolePerspectiveTabs } from '../bindRoleTabs.ts';

describe('examples/shared layoutDogfood bindRoleTabs', () => {
  it('handles root elements cleanly when no role tabs or disclosures exist', () => {
    const fakeRoot = {
      querySelector: () => null,
      querySelectorAll: () => [],
    };

    assert.doesNotThrow(() => {
      bindRolePerspectiveTabs(fakeRoot, () => undefined);
    });
  });
});
