import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_HARNESS_LOAD_MATRIX } from '../harnessLoadCatalog.ts';

describe('harnessLoadCatalog', () => {
  it('defines all 6 harness dispositions and load orders', () => {
    assert.equal(DEFAULT_HARNESS_LOAD_MATRIX.length, 6);
    assert.equal(DEFAULT_HARNESS_LOAD_MATRIX.find((c) => c.harness === 'cursor')?.disposition, 'workspace-only');
    assert.equal(DEFAULT_HARNESS_LOAD_MATRIX.find((c) => c.harness === 'copilot')?.disposition, 'workspace-only');
  });
});
