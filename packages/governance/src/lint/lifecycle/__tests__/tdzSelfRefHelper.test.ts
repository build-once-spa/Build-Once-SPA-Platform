import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { hasFreeReference, unwrapInitializer } from '../tdzSelfRefHelper.ts';

describe('tdzSelfRefHelper', () => {
  it('unwraps parens, casts, and await expressions', () => {
    const sf = ts.createSourceFile('src/a.ts', 'const x = await (fn() as unknown as Promise<number>);', ts.ScriptTarget.Latest, true);
    const stmt = sf.statements[0];
    assert.ok(stmt && ts.isVariableStatement(stmt));
    const init = stmt.declarationList.declarations[0]?.initializer;
    assert.ok(init);
    const unwrapped = unwrapInitializer(ts, init);
    assert.ok(ts.isCallExpression(unwrapped));
  });

  it('detects free references while ignoring property names and shadowed bindings', () => {
    const sf = ts.createSourceFile('src/b.ts', 'fn({ x: 1, cb: (x) => x }, () => x)', ts.ScriptTarget.Latest, true);
    const stmt = sf.statements[0];
    assert.ok(stmt && ts.isExpressionStatement(stmt));
    assert.equal(hasFreeReference(ts, stmt.expression, 'x', true), true);

    const sfClean = ts.createSourceFile('src/c.ts', 'fn({ x: 1, cb: (x) => x })', ts.ScriptTarget.Latest, true);
    const stmtClean = sfClean.statements[0];
    assert.ok(stmtClean && ts.isExpressionStatement(stmtClean));
    assert.equal(hasFreeReference(ts, stmtClean.expression, 'x', true), false);
  });
});
