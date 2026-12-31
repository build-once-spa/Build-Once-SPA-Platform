import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { collectDeprecatedExports, collectLocalImports } from '../deprecationAstHelpers.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('deprecationAstHelpers', () => {
  it('collects exported @deprecated declarations and ignores non-exported ones', () => {
    const code = [
      '/** @deprecated Use b instead. sunset: 2027-01-01 */',
      'export function a(): void {}',
      '/** @deprecated internal */',
      'function internalFn(): void {}',
      '/** @deprecated Use NewClass instead. tracking: #12 */',
      'export class OldClass {}',
    ].join('\n');
    const sf = ts.createSourceFile('sample.ts', code, ts.ScriptTarget.Latest, true);
    const exports = collectDeprecatedExports(ts, sf);
    assert.deepEqual(
      exports.map((e) => e.symbol),
      ['a', 'OldClass'],
    );
  });

  it('resolves local relative imports including .js-to-.ts mapping', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dep-ast-'));
    tempDirs.push(dir);
    const target = path.join(dir, 'target.ts');
    const caller = path.join(dir, 'caller.ts');
    fs.writeFileSync(target, 'export const oldX = 1;\nexport default function defFn() {}\n', 'utf8');
    const callerCode = [
      "import defAlias, { oldX as renamed } from './target.js';",
      "import { external } from 'some-pkg';",
      'void defAlias; void renamed; void external;',
    ].join('\n');
    fs.writeFileSync(caller, callerCode, 'utf8');
    const sf = ts.createSourceFile(caller, callerCode, ts.ScriptTarget.Latest, true);
    const imports = collectLocalImports(ts, sf, caller);
    assert.deepEqual(
      imports.map((i) => ({ targetFile: i.targetFile, symbol: i.symbol })),
      [
        { targetFile: path.resolve(target), symbol: 'default' },
        { targetFile: path.resolve(target), symbol: 'oldX' },
      ],
    );
  });
});
