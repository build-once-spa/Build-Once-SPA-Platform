import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkProdPurityAst, isMockImportAllowlisted } from '../prodPurityAstCheck.ts';

describe('prodPurityAstCheck', () => {
  it('catches require(), dynamic import(), and re-exports of test/mock modules', () => {
    const code = [
      "export { mockFn } from './helpers.spec.ts';",
      "const m = require('vitest');",
      "const dyn = () => import('./legacy-conformance.ts');",
      'export { m, dyn };',
    ].join('\n');
    const sf = ts.createSourceFile('src/entry.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkProdPurityAst(ts, sf, 'src/entry.ts');
    assert.equal(hits.length, 3);
  });

  it('matches allowMockImports prefixes and globs', () => {
    assert.equal(isMockImportAllowlisted('apps/workbench/src/main.ts', ['apps/workbench/**']), true);
    assert.equal(isMockImportAllowlisted('packages/core/src/main.ts', ['apps/workbench/**']), false);
  });
});
