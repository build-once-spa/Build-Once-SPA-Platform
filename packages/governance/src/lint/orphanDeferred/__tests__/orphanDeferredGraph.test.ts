import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectImportSpecifiers, detectGenericDeferredBucket } from '../orphanDeferredGraph.ts';

describe('orphanDeferredGraph helpers', () => {
  it('collects static, re-export, and dynamic import specifiers', () => {
    const sf = ts.createSourceFile(
      'sample.ts',
      [
        'import { a } from "./a.ts";',
        'export { b } from "#deferred/b";',
        'const load = () => import("./c.ts");',
      ].join('\n'),
      ts.ScriptTarget.Latest,
      true,
    );
    assert.deepEqual(collectImportSpecifiers(ts, sf), ['./a.ts', '#deferred/b', './c.ts']);
  });

  it('distinguishes generic deferred/ buckets from domain-owned deferred/ folders', () => {
    assert.equal(detectGenericDeferredBucket('src/deferred/foo.ts', ['deferred']), 'deferred');
    assert.equal(detectGenericDeferredBucket('src/billing/deferred/foo.ts', ['deferred']), null);
  });
});
