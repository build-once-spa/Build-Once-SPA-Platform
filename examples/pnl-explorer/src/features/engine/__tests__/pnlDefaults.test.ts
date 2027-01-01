import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ASSET_CLASS_LABEL,
  DEFAULT_BENCHMARK_ITERATIONS,
  DEFAULT_REGION_LABEL,
} from '../pnlDefaults.ts';

describe('pnlDefaults', () => {
  it('exposes canonical benchmark and fallback labels', () => {
    assert.equal(DEFAULT_BENCHMARK_ITERATIONS, 8);
    assert.equal(DEFAULT_REGION_LABEL, 'Americas');
    assert.equal(DEFAULT_ASSET_CLASS_LABEL, 'Rates');
  });
});
