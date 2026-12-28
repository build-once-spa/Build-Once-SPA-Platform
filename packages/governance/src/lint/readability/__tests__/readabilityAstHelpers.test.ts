import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { hasExportModifier, hasLeadingJsDoc, isObjectContractStatement } from '../readabilityAstHelpers.ts';

describe('readabilityAstHelpers', () => {
  it('detects export modifiers, JSDoc comments, and object contract statements', () => {
    const code = [
      '/** Contract interface. */',
      'export interface Opts { readonly a: number; }',
      'export type Alias = { readonly b: string };',
      'export const FROZEN = Object.freeze({ ok: true } as const);',
      'const PRIVATE = { ok: false };',
      'export const NUM = 42;',
    ].join('\n');

    const sf = ts.createSourceFile('sample.ts', code, ts.ScriptTarget.Latest, true);
    const [s0, s1, s2, s3, s4] = sf.statements;
    assert.ok(s0 && s1 && s2 && s3 && s4);

    assert.equal(hasExportModifier(ts, s0), true);
    assert.equal(hasExportModifier(ts, s3), false);
    assert.equal(hasLeadingJsDoc(ts, code, s0), true);
    assert.equal(hasLeadingJsDoc(ts, code, s1), false);

    assert.equal(isObjectContractStatement(ts, s0), 'interface Opts');
    assert.equal(isObjectContractStatement(ts, s1), 'type Alias');
    assert.equal(isObjectContractStatement(ts, s2), 'const FROZEN');
    assert.equal(isObjectContractStatement(ts, s3), null);
    assert.equal(isObjectContractStatement(ts, s4), null);
  });
});
