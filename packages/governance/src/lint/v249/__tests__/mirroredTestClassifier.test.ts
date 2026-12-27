import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import {
  CATALOG_FILE_RE,
  collectLocalBindings,
  hasRuntimeValueExport,
  isBehavioralStatement,
} from '../mirroredTestClassifier.ts';

describe('mirroredTestClassifier', () => {
  it('distinguishes behavioral exports from pure static catalogs and type-only modules', () => {
    const behavioralSf = ts.createSourceFile(
      'service.ts',
      'const make = () => 1;\nexport const value = make();\n',
      ts.ScriptTarget.Latest,
      true,
    );
    const behavioralLocals = collectLocalBindings(ts, behavioralSf);
    assert.equal(
      behavioralSf.statements.some((s) => isBehavioralStatement(ts, s, false, behavioralLocals)),
      true,
    );
    assert.equal(hasRuntimeValueExport(ts, behavioralSf), true);

    const staticDataSf = ts.createSourceFile(
      'navData.ts',
      "export const ITEMS = Object.freeze([{ id: 'home' }]);\n",
      ts.ScriptTarget.Latest,
      true,
    );
    const dataLocals = collectLocalBindings(ts, staticDataSf);
    assert.equal(CATALOG_FILE_RE.test('navData.ts'), true);
    assert.equal(
      staticDataSf.statements.some((s) => isBehavioralStatement(ts, s, true, dataLocals)),
      false,
    );
    assert.equal(hasRuntimeValueExport(ts, staticDataSf), true);

    const typesOnlySf = ts.createSourceFile(
      'contracts.ts',
      'export interface Contract { ok: boolean }\nexport type Id = string;\n',
      ts.ScriptTarget.Latest,
      true,
    );
    assert.equal(hasRuntimeValueExport(ts, typesOnlySf), false);
  });
});
