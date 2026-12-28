import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkExplicitPackageBoundaries } from '../packageBoundariesCheck.ts';

describe('packageBoundariesCheck', () => {
  it('flags missing exports, wildcard exports, and deep cross-package imports', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-bnd-'));
    try {
      const pkgA = path.join(dir, 'packages', 'a');
      const pkgB = path.join(dir, 'packages', 'b');
      fs.mkdirSync(path.join(pkgA, 'src'), { recursive: true });
      fs.mkdirSync(path.join(pkgB, 'src'), { recursive: true });
      fs.writeFileSync(path.join(pkgA, 'package.json'), JSON.stringify({
        name: '@o/a',
        exports: { '.': { import: './dist/index.js' }, './*': { import: './dist/*.js' } },
      }));
      fs.writeFileSync(path.join(pkgB, 'package.json'), JSON.stringify({ name: '@o/b' }));
      fs.writeFileSync(path.join(pkgB, 'src', 'index.ts'), "import { x } from '@o/a/src/secret.ts';\nexport const y = x;\n");

      const hits = checkExplicitPackageBoundaries(ts, dir, ['packages/b/src/index.ts'], new Set());
      assert.equal(hits.length, 3);
      assert.ok(hits.every((h) => h.includes('RFC-001-EXPLICIT-PACKAGE-BOUNDARIES')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
