import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { lintPackageExportMap } from '../exportMapLint.ts';
import type { DiscoveredPackage } from '#npm-publisher/types';

describe('exportMapLint', () => {
  it('rejects missing exports, wildcard "./*" exports, and deep cross-package imports', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-expmap-'));
    try {
      await fs.mkdir(path.join(dir, 'dist'), { recursive: true });
      await fs.mkdir(path.join(dir, 'src'), { recursive: true });
      await fs.writeFile(path.join(dir, 'dist/index.js'), '');
      await fs.writeFile(path.join(dir, 'dist/index.d.ts'), '');
      await fs.writeFile(
        path.join(dir, 'src/index.ts'),
        "import { x } from '@openclient/core/src/secret.ts';\nexport const y = x;\n",
      );

      const wildcardPkg: DiscoveredPackage = {
        name: '@openclient/demo',
        version: '1.0.0',
        dir,
        manifestPath: path.join(dir, 'package.json'),
        manifest: {
          name: '@openclient/demo',
          version: '1.0.0',
          exports: {
            '.': {
              '@openclient/source': './src/index.ts',
              types: './dist/index.d.ts',
              import: './dist/index.js',
            },
            './*': { import: './dist/*.js' },
          },
        },
        internalDependencies: [],
      };

      const bad = await lintPackageExportMap(wildcardPkg);
      assert.equal(bad.ok, false);
      assert.ok(bad.errors.some((e) => e.includes('wildcard export "./*"')));
      assert.ok(bad.errors.some((e) => e.includes('deep cross-package import')));

      const missingExp = await lintPackageExportMap({ ...wildcardPkg, manifest: { name: '@openclient/demo' } });
      assert.equal(missingExp.ok, false);
      assert.ok(missingExp.errors.some((e) => e.includes('missing explicit "exports"')));

      await fs.writeFile(path.join(dir, 'src/index.ts'), "export const ok = 1;\n");
      const clean = await lintPackageExportMap({
        ...wildcardPkg,
        manifest: {
          name: '@openclient/demo',
          exports: {
            '.': {
              '@openclient/source': './src/index.ts',
              types: './dist/index.d.ts',
              import: './dist/index.js',
            }
          },
        },
      });
      assert.equal(clean.ok, true);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
