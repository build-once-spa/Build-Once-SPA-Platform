import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkStrictTypeOnlyImportsInFile } from '../strictTypeImportCheck.ts';

describe('checkStrictTypeOnlyImportsInFile', () => {
  it('flags value-syntax imports used solely in type positions while preserving runtime uses and Heritage extends', () => {
    const code = [
      "import { EnvTier, LoggerLike, createLogger, BaseClass, RuntimeIface, UnusedVal } from './deps.ts';",
      "import type { Signal } from './state.ts';",
      'export class Derived extends BaseClass implements RuntimeIface {',
      '  readonly tier: EnvTier = "prod";',
      '  readonly logger: LoggerLike = createLogger();',
      '  readonly sig?: Signal<string>;',
      '}',
      'export type UnusedTypeAlias = typeof UnusedVal;',
    ].join('\n');

    const sf = ts.createSourceFile('src/mod.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkStrictTypeOnlyImportsInFile(ts, sf, 'src/mod.ts');

    const flagged = hits.map((h) => h.match(/"([^"]+)"/)?.[1]);
    assert.deepEqual(flagged, ['EnvTier', 'LoggerLike', 'RuntimeIface', 'UnusedVal']);
    assert.ok(hits.every((h) => h.includes('strict-type-only-imports')));
  });

  it('ignores completely unused imports and preserves shorthand object / typeof runtime expressions', () => {
    const code = [
      "import { NeverUsed, ShorthandVal, TypeofRuntimeVal, ReExportedType } from './deps.ts';",
      'export const obj = { ShorthandVal };',
      'export const kind = typeof TypeofRuntimeVal;',
      'export type { ReExportedType };',
    ].join('\n');

    const sf = ts.createSourceFile('src/mod2.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkStrictTypeOnlyImportsInFile(ts, sf, 'src/mod2.ts');

    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes('"ReExportedType"'));
  });
});
