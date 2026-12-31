import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkContractSourceAst, collectContractSourceFiles } from '../contractAstChecks.ts';

describe('contractAstChecks', () => {
  it('excludes test files and .d.ts files when collecting src files', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ast-collect-'));
    try {
      fs.mkdirSync(path.join(dir, 'src', '__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), 'export type A = string;\n');
      fs.writeFileSync(path.join(dir, 'src', 'types.d.ts'), 'export type B = number;\n');
      fs.writeFileSync(path.join(dir, 'src', 'index.test.ts'), 'export {};\n');
      fs.writeFileSync(path.join(dir, 'src', '__tests__', 'a.test.ts'), 'export {};\n');
      const files = collectContractSourceFiles(dir);
      assert.equal(files.length, 1);
      assert.ok(files[0]?.endsWith(path.join('src', 'index.ts')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('allows property names matching DOM globals, pure Object.freeze enum objects, and relative imports', () => {
    const code = `import { TOKENS } from './tokens.ts';\nexport interface DocRef { readonly document: string; }\nexport const REF = { kind: TOKENS } as const;\nexport const TIER = /*#__PURE__*/ Object.freeze({ DEV: 'dev', PROD: 'prod' } as const);\n`;
    const sf = ts.createSourceFile('src/index.ts', code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkContractSourceAst(ts, sf, 'packages/c/src/index.ts'), []);
  });
});
