import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '../adapters.ts';
import { isAdapterPathProtected, resolveAdapters, resolveHarnessAdapter } from '../mineSettings.ts';

describe('mineSettings', () => {
  it('resolves known adapters and rejects unknown harness ids', () => {
    const all = resolveAdapters(DEFAULT_HARNESS_CONFIG_REGISTRY);
    assert.ok(all.length > 0);
    assert.throws(() => resolveHarnessAdapter(DEFAULT_HARNESS_CONFIG_REGISTRY, 'unknown-harness'), /Unknown harness/);

    const first = all[0];
    if (first) {
      assert.equal(typeof isAdapterPathProtected(first, '/tmp/nonexistent.json'), 'boolean');
    }
  });
});
