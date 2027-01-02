import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_MODULE_EXPORTS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkModuleExports, countModuleExports } from '../moduleExportsCheck.ts';

function writeTmp(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-mod-exports-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('checkModuleExports', () => {
  it('enforces maxValueExports ceiling while exempting barrels and type modules', () => {
    const tmp = writeTmp({
      'src/service.ts': [
        'export interface PublicCfg { a: string; }',
        'export const a = 1;',
        'export const b = 2;',
        'export function c() { return 3; }',
        'export function d() { return 4; }',
        'export function e() { return 5; }',
      ].join('\n'),
      'src/types.ts': 'export type T1 = string;\nexport type T2 = number;\nexport interface T3 {}\nexport interface T4 {}\nexport interface T5 {}\n',
      'src/index.ts': "export * from './service.ts';\nexport { T1 } from './types.ts';\n",
      'src/allowlisted.ts': 'export const a = 1, b = 2, c = 3, d = 4, e = 5;\n',
    });

    try {
      const sf = ts.createSourceFile('service.ts', fs.readFileSync(path.join(tmp, 'src/service.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
      assert.deepEqual(countModuleExports(ts, sf), {
        valueExports: 5,
        typeExports: 1,
        reexports: 0,
        totalExports: 6,
      });

      const files = [
        'src/service.ts',
        'src/types.ts',
        'src/index.ts',
        'src/allowlisted.ts',
      ].map((f) => path.join(tmp, f));
      const res = checkModuleExports(ts, tmp, files, {
        ...DEFAULT_MODULE_EXPORTS_CONFIG,
        mode: 'error',
        maxValueExports: 4,
        scope: 'all',
        allowlist: ['src/allowlisted.ts'],
      });
      assert.equal(res.violations.length, 1);
      assert.ok(res.violations[0]?.includes('src/service.ts:1:') && res.violations[0]?.includes('5 runtime values (max 4'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
