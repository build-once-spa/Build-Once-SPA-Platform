import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createContinuousQuantizer, createUniformQuantizer } from '@build-once-spa/math/quantize';

describe('@build-once-spa/math/quantize', () => {
  it('resolves ordered discrete bands, clamps domain bounds, and returns cumulative slices', () => {
    const q = createContinuousQuantizer({
      domain: [0, 1],
      bands: [
        { upTo: 0.24, value: 'advisory' as const },
        { upTo: 0.49, value: 'expressions' as const },
        { upTo: 0.74, value: 'internal' as const },
        { upTo: 0.99, value: 'exported' as const },
        { upTo: 1, value: 'strict-this' as const },
      ],
    });

    assert.equal(q.resolve(-0.5), 'advisory');
    assert.equal(q.resolve(0.24), 'advisory');
    assert.equal(q.resolve(0.25), 'expressions');
    assert.equal(q.resolve(0.75), 'exported');
    assert.equal(q.resolve(1.5), 'strict-this');
    assert.deepEqual(q.resolveCumulative(0.75), [
      'advisory',
      'expressions',
      'internal',
      'exported',
    ]);
    assert.equal(q.normalize(50, 0, 100), 0.5);
  });

  it('applies hysteresis deadband and partitions uniform domains cleanly', () => {
    const q = createUniformQuantizer(['mobile', 'tablet', 'desktop'] as const, [0, 1200], 30);
    assert.equal(q.resolve(390), 'mobile');
    assert.equal(q.resolve(420, 'mobile'), 'mobile');
    assert.equal(q.resolve(435, 'mobile'), 'tablet');
    assert.equal(q.resolve(1200), 'desktop');
  });

  it('throws fail-fast TypeError on invalid domain, empty bands, non-monotonic breakpoints, or NaN inputs', () => {
    assert.throws(() => createContinuousQuantizer({ bands: [] }), TypeError);
    assert.throws(() => createContinuousQuantizer({ domain: [1, 1], bands: [{ upTo: 1, value: 'a' }] }), TypeError);
    assert.throws(
      () =>
        createContinuousQuantizer({
          bands: [
            { upTo: 0.5, value: 'a' },
            { upTo: 0.5, value: 'b' },
          ],
        }),
      TypeError,
    );
    const q = createUniformQuantizer(['a', 'b']);
    assert.throws(() => q.resolve(Number.NaN), TypeError);
  });
});
