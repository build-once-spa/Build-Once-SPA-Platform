import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkNoUnionStringWidening } from '../noUnionStringWidening.ts';

describe('no-union-string-widening', () => {
  it('flags string literal unions widened with raw string and allows closed unions', () => {
    const bad = ts.createSourceFile('a.ts', `export type RouteMode = 'hash' | 'history' | string;\n`, ts.ScriptTarget.Latest, true);
    const good = ts.createSourceFile('a.ts', `export type RouteMode = 'hash' | 'history';\n`, ts.ScriptTarget.Latest, true);
    const hits = checkNoUnionStringWidening(ts, bad, 'src/a.ts');
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /no-union-string-widening/);
    assert.deepEqual(checkNoUnionStringWidening(ts, good, 'src/a.ts'), []);
  });
});
