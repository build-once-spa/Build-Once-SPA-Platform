import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { findNearestPackageMeta, resolveTopoImportSpecifier, type PackageManifestMeta } from '../topoPackageMeta.ts';

describe('topoPackageMeta', () => {
  it('resolves nearest package exports and #alias imports', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-tpm-'));
    try {
      const pkg = path.join(dir, 'packages', 'demo');
      fs.mkdirSync(path.join(pkg, 'src'), { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/demo',
        exports: { '.': { import: './dist/index.js' } },
        imports: { '#demo/*.ts': { '@openclient/source': './src/*.ts' } },
      }));
      const file = path.join(pkg, 'src', 'a.ts');
      fs.writeFileSync(file, '');

      const cache = new Map<string, PackageManifestMeta | null>();
      const meta = findNearestPackageMeta(file, dir, cache);
      assert.ok(meta);
      assert.equal(meta.declaredTargets.has('src/index.ts'), true);

      const known = new Set(['packages/demo/src/a.ts', 'packages/demo/src/b.ts']);
      assert.equal(resolveTopoImportSpecifier('packages/demo/src/a.ts', '#demo/b.ts', dir, known, meta), 'packages/demo/src/b.ts');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
