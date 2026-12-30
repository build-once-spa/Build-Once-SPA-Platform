import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canonicalizeValue,
  serializeManifestBundleYaml,
  toCanonicalJson,
  toCanonicalYaml,
} from '../canonicalSerialize.ts';

describe('canonicalSerialize', () => {
  it('produces byte-identical YAML and JSON regardless of object key insertion order', () => {
    const first = {
      z: 1,
      a: { d: 'hello: world', b: true, c: undefined },
      m: ['two', 'one', ''],
    };
    const second = {
      m: ['two', 'one', ''],
      a: { c: undefined, b: true, d: 'hello: world' },
      z: 1,
    };

    assert.equal(toCanonicalJson(first), toCanonicalJson(second));
    assert.equal(toCanonicalYaml(first), toCanonicalYaml(second));
    assert.deepEqual(canonicalizeValue(first), {
      a: { b: true, d: 'hello: world' },
      m: ['two', 'one', ''],
      z: 1,
    });
  });

  it('quotes YAML-unsafe scalars and emits multi-document bundles', () => {
    const yaml = serializeManifestBundleYaml([
      {
        apiVersion: 'v1',
        kind: 'ConfigMap',
        metadata: { name: 'test', labels: { empty: '', boolLike: 'true', numeric: '123' } },
        items: [],
        extra: {},
      },
    ]);

    assert.match(yaml, /^---\n/);
    assert.match(yaml, /boolLike: "true"/);
    assert.match(yaml, /empty: ""/);
    assert.match(yaml, /numeric: "123"/);
    assert.match(yaml, /items: \[\]/);
    assert.match(yaml, /extra: \{\}/);
  });
});
