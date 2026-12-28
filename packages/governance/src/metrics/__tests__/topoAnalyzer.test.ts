import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { analyzeRepoTopology } from '../topoAnalyzer.ts';

describe('topoAnalyzer', () => {
  it('emits schema-validated deterministic report for runtime and full graphs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-topo-an-'));
    try {
      const pkgDir = path.join(dir, 'packages', 'alpha');
      fs.mkdirSync(path.join(pkgDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify({
        name: '@o/alpha',
        exports: { '.': { import: './dist/index.js' } },
      }));
      fs.writeFileSync(path.join(pkgDir, 'src', 'index.ts'), "export { a } from './a.ts';\n");
      fs.writeFileSync(path.join(pkgDir, 'src', 'a.ts'), "import { b } from './b.ts';\nexport const a = b + 1;\n");
      fs.writeFileSync(path.join(pkgDir, 'src', 'b.ts'), "import type { T } from './a.ts';\nexport type T = number;\nexport const b = 1;\n");

      const report = analyzeRepoTopology(ts, { rootDir: dir, targetSubdir: 'packages' });
      assert.equal(report.schemaVersion, '1.0');
      assert.equal(report.runtime.sccCount, 0);
      assert.equal(report.full.sccCount, 1);
      assert.equal(report.undeclaredBarrelCount, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
