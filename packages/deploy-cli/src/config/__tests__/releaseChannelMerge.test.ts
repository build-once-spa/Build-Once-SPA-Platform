import test from 'node:test';
import assert from 'node:assert/strict';

import { canonicalJsonStringify, mergeOverlayLayers } from '../releaseChannelMerge.ts';
import { ReleaseChannelConfigError } from '../releaseChannelSchema.ts';

test('mergeOverlayLayers enforces base -> channel -> env precedence and deterministic key order', () => {
  const merged = mergeOverlayLayers(
    { zKey: 'base-z', nested: { b: 1, a: 2 } },
    { nested: { a: 20 } },
    { zKey: 'env-z' },
    true,
  );

  assert.equal(merged.config['zKey'], 'env-z');
  assert.deepEqual(merged.config['nested'], { a: 20, b: 1 });
  assert.deepEqual(merged.sources, {
    'nested.a': 'channel',
    'nested.b': 'base',
    zKey: 'env',
  });

  const jsonA = canonicalJsonStringify({ b: 1, a: { d: 4, c: 3 } });
  const jsonB = canonicalJsonStringify({ a: { c: 3, d: 4 }, b: 1 });
  assert.equal(jsonA, jsonB);
});

test('mergeOverlayLayers rejects undeclared keys when strictBaseKeys is true', () => {
  assert.throws(
    () => mergeOverlayLayers({ known: true }, { unknown: true }, undefined, true),
    (err: unknown) => err instanceof ReleaseChannelConfigError && err.code === 'UNKNOWN_KEY',
  );

  const nonStrict = mergeOverlayLayers({ known: true }, { added: 'yes' }, undefined, false);
  assert.equal(nonStrict.config['added'], 'yes');
  assert.equal(nonStrict.sources['added'], 'channel');
});
