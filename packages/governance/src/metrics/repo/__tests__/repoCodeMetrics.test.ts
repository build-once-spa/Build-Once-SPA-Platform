import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { collectRepoEncapsulationMetrics } from '../repoCodeMetrics.ts';

describe('repoCodeMetrics', () => {
  it('measures export density, upward relative import depth, and arrow-first purity', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-code-'));
    try {
      fs.mkdirSync(path.join(dir, 'src', 'nested', 'deep'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'src', '__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'a.ts'), 'export const x = 1;\nexport const f = () => x;\n');
      fs.writeFileSync(path.join(dir, 'src', 'nested', 'deep', 'b.ts'), "import { x } from '../../a.ts';\nexport function legacy() { return x; }\nexport const g = () => x;\nexport const h = 3;\n");
      fs.writeFileSync(path.join(dir, 'src', '__tests__', 'a.test.ts'), 'export function ignoredInTests() {}\n');

      const files = collectTsFiles(dir, new Set(['node_modules', 'dist', '.git']));
      const encap = collectRepoEncapsulationMetrics(ts, dir, files);

      assert.equal(encap.filesScanned, 2);
      assert.equal(encap.maxExportsPerFile, 3);
      assert.equal(encap.meanExportsPerFile, 2.5);
      assert.equal(encap.maxUpwardRelativeImportDepth, 2);
      assert.equal(encap.nonArrowFunctionCount, 1);
      assert.equal(encap.arrowFunctionCount, 2);
      assert.equal(encap.arrowFirstPct, 66.67);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
