import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSemanticReadability } from '../readabilityChecks.ts';

describe('checkSemanticReadability', () => {
  it('flags missing JSDoc on exported contracts and dense statement blocks without blank lines', () => {
    const badCode = [
      'export interface Config { readonly x: number; }',
      'export function run(): number {',
      '  const a = 1;',
      '  const b = 2;',
      '  const c = 3;',
      '  const d = 4;',
      '  const e = 5;',
      '  const f = 6;',
      '  const g = 7;',
      '  return a + b + c + d + e + f + g;',
      '}',
    ].join('\n');

    const sfBad = ts.createSourceFile('src/bad.ts', badCode, ts.ScriptTarget.Latest, true);
    const hits = checkSemanticReadability(ts, sfBad, badCode, 'src/bad.ts');
    assert.ok(hits.some((h) => h.includes('missing descriptive JSDoc')));
    assert.ok(hits.some((h) => h.includes('dense statement block')));

    const goodCode = [
      '/** Validated config. */',
      'export interface Config { readonly x: number; }',
      'export function run(): number {',
      '  const a = 1;',
      '  const b = 2;',
      '',
      '  return a + b;',
      '}',
    ].join('\n');
    const sfGood = ts.createSourceFile('src/good.ts', goodCode, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkSemanticReadability(ts, sfGood, goodCode, 'src/good.ts'), []);
  });
});
