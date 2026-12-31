import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UnknownRegistryKeyError, assertSpanCoverage, checkSpanCoverage } from '../spanCoverage.ts';

describe('spanCoverage runtime helpers', () => {
  it('passes when primary and companion registries share the exact same keys', () => {
    const res = checkSpanCoverage({ home: 1, settings: 2 }, { home: 'a', settings: 'b' });
    assert.equal(res.ok, true);
    assert.equal(res.primaryCount, 2);
    assert.equal(res.companionCount, 2);
    assert.deepEqual(res.mismatch, { missingInCompanion: [], extraInCompanion: [] });
    assert.doesNotThrow(() => assertSpanCoverage('routes', { home: 1 }, { home: 'a' }));
  });

  it('throws descriptive error on missing or extra keys', () => {
    assert.throws(
      () => assertSpanCoverage('routes', { home: 1, about: 2 }, { home: 'a', extra: 'b' }),
      /CoupledSpan "routes" totality violation: missing in companion: \[about\]; extra in companion: \[extra\]/,
    );
  });

  it('exposes typed UnknownRegistryKeyError', () => {
    const err = new UnknownRegistryKeyError('viewRegistry', 'unknown');
    assert.equal(err.name, 'UnknownRegistryKeyError');
    assert.equal(err.registryName, 'viewRegistry');
    assert.equal(err.key, 'unknown');
  });
});
