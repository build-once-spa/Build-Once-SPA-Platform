import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { runArchitectureGate } from '../architectureGate.ts';

describe('architectureGate', () => {
  it('fails on runtime import cycles and unwaived >250 LOC files while logging active waivers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-archgate-'));
    try {
      const pkgDir = path.join(dir, 'packages', 'demo', 'src');
      fs.mkdirSync(pkgDir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages', 'demo', 'package.json'), JSON.stringify({
        name: '@o/demo',
        exports: { '.': { import: './dist/index.js' } },
      }));
      fs.writeFileSync(path.join(pkgDir, 'a.ts'), "import { b } from './b.ts';\nexport const a = b + 1;\n");
      fs.writeFileSync(path.join(pkgDir, 'b.ts'), "import { a } from './a.ts';\nexport const b = a + 1;\n");
      fs.writeFileSync(path.join(pkgDir, 'waived.ts'), new Array(260).fill('export const x = 1;').join('\n'));
      fs.writeFileSync(path.join(pkgDir, 'oversized.ts'), new Array(260).fill('export const y = 1;').join('\n'));

      const report = runArchitectureGate(ts, {
        rootDir: dir,
        targetSubdir: 'packages',
        waivers: [{
          file: 'packages/demo/src/waived.ts',
          reason: 'legacy adapter split pending',
          owner: '@alice',
          ticket: '#404',
        }],
      });

      assert.equal(report.schemaVersion, '1.0');
      assert.equal(report.ok, false);
      assert.equal(report.exitCode, 1);
      assert.equal(report.cycleCount, 1);
      assert.equal(report.loggedWaivers.length, 1);
      assert.equal(report.loggedWaivers[0]?.ticket, '#404');
      assert.ok(report.violations.some((v) => v.includes('cycle')));
      assert.ok(report.violations.some((v) => v.includes('oversized.ts')));
      assert.equal(report.violations.some((v) => v.includes('waived.ts')), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
