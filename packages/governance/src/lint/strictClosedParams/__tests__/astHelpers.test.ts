import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import {
  getNodeLine,
  hasExportModifier,
  isFrozenEnumObjectInitializer,
  isStringLiteralType,
} from '../astHelpers.ts';

describe('strictClosedParams/astHelpers', () => {
  it('detects export modifiers, frozen enum initializers, and string literal types', () => {
    const sf = ts.createSourceFile(
      'sample.ts',
      `export const A = Object.freeze({ X: 'x', Y: 'y' } as const);\nexport type B = 'x';\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    const varStmt = sf.statements[0];
    const typeStmt = sf.statements[1];
    assert.ok(varStmt && ts.isVariableStatement(varStmt));
    assert.ok(typeStmt && ts.isTypeAliasDeclaration(typeStmt));
    assert.equal(hasExportModifier(ts, varStmt), true);
    assert.equal(getNodeLine(sf, varStmt), 1);
    assert.equal(isFrozenEnumObjectInitializer(ts, varStmt.declarationList.declarations[0]!.initializer!), true);
    assert.equal(isStringLiteralType(ts, typeStmt.type), true);
  });
});
