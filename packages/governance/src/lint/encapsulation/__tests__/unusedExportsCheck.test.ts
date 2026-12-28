import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_UNUSED_SYMBOLS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkUnusedExports, collectDeclaredExports } from '../unusedExportsCheck.ts';

function writeTmp(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-unused-exp-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('checkUnusedExports', () => {
  it('flags zero-consumer and test-only exports while allowing production & barrel consumers', () => {
    const tmp = writeTmp({
      'package.json': JSON.stringify({ name: '@demo/repo', exports: { '.': './src/index.ts' } }),
      'src/index.ts': "export { prodApi } from './service.ts';\n",
      'src/service.ts': [
        'export function prodApi() { return 1; }',
        'export function testOnlyHelper() { return 2; }',
        'export const deadExport = 3;',
      ].join('\n'),
      'src/__tests__/service.test.ts': "import { testOnlyHelper } from '../service.ts';\nexport const x = testOnlyHelper();\n",
    });

    try {
      const sf = ts.createSourceFile('service.ts', fs.readFileSync(path.join(tmp, 'src/service.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
      assert.deepEqual(
        collectDeclaredExports(ts, sf).map((d) => d.name),
        ['prodApi', 'testOnlyHelper', 'deadExport'],
      );

      const allFiles = ['src/index.ts', 'src/service.ts', 'src/__tests__/service.test.ts'].map((f) => path.join(tmp, f));
      const strict = checkUnusedExports(ts, tmp, allFiles, {
        ...DEFAULT_UNUSED_SYMBOLS_CONFIG,
        mode: 'error',
        scope: 'all',
      });
      assert.equal(strict.violations.length, 2);
      assert.ok(strict.violations.some((v) => v.includes('test-only export "testOnlyHelper"') && v.includes('RFC-001-NO-UNUSED-EXPORTS')));
      assert.ok(strict.violations.some((v) => v.includes('unused export "deadExport"') && v.includes('RFC-001-NO-UNUSED-EXPORTS')));

      const allowTestConsumers = checkUnusedExports(ts, tmp, allFiles, {
        ...DEFAULT_UNUSED_SYMBOLS_CONFIG,
        mode: 'error',
        scope: 'all',
        includeTestsAsConsumers: true,
      });
      assert.equal(allowTestConsumers.violations.length, 1);
      assert.ok(allowTestConsumers.violations[0]?.includes('deadExport'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
