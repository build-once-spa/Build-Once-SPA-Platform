import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_UNUSED_SYMBOLS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkUnusedImports, checkUnusedImportsInFile } from '../unusedImportsCheck.ts';

describe('checkUnusedImports', () => {
  it('flags unused value and type imports while allowing value, shorthand, re-export, and type usages', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-unused-imp-'));
    try {
      const target = path.join(tmp, 'sample.ts');
      const code = [
        "import usedDefault from './a.ts';",
        "import unusedDefault from './b.ts';",
        "import { usedVal, unusedVal, shorthandVal } from './c.ts';",
        "import type { UsedType, UnusedType } from './d.ts';",
        "import './sideEffect.ts';",
        'export const out: UsedType = usedDefault(usedVal);',
        'export const obj = { shorthandVal, literalOnly: { unusedVal: 1 } };',
        'export const propAccess = obj.unusedDefault;',
      ].join('\n');
      fs.writeFileSync(target, code, 'utf8');

      const sf = ts.createSourceFile(target, code, ts.ScriptTarget.Latest, true);
      const fileHits = checkUnusedImportsInFile(ts, sf, 'sample.ts');
      assert.equal(fileHits.length, 3);
      assert.ok(fileHits.some((h) => h.includes('unusedDefault')));
      assert.ok(fileHits.some((h) => h.includes('unusedVal')));
      assert.ok(fileHits.some((h) => h.includes('UnusedType')));

      const res = checkUnusedImports(ts, tmp, [target], {
        ...DEFAULT_UNUSED_SYMBOLS_CONFIG,
        mode: 'error',
        newFiles: ['sample.ts'],
      });
      assert.equal(res.violations.length, 3);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
