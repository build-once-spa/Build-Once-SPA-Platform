import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { collectScriptsByFile } from '../v8CoverageParser.ts';

describe('collectScriptsByFile', () => {
  it('filters V8 coverage JSON entries by includes and excludes', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v8-parse-'));
    try {
      const srcDir = path.join(dir, 'packages/a/src');
      const covDir = path.join(dir, 'cov');
      fs.mkdirSync(srcDir, { recursive: true });
      fs.mkdirSync(covDir, { recursive: true });
      const file = path.join(srcDir, 'mod.ts');
      fs.writeFileSync(file, 'export const x = 1;\n');

      fs.writeFileSync(
        path.join(covDir, 'coverage-1.json'),
        JSON.stringify({
          result: [
            { url: pathToFileURL(file).href, functions: [] },
            { url: 'node:internal/test', functions: [] },
          ],
        }),
      );

      const map = collectScriptsByFile(covDir, dir, ['packages/*/src/**'], ['**/__tests__/**']);
      assert.equal(map.size, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
