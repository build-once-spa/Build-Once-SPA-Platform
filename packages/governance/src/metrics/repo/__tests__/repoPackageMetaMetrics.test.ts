import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectPackageMetadataCompleteness, discoverRepoPackageDirs } from '../repoPackageMetaMetrics.ts';

describe('repoPackageMetaMetrics', () => {
  it('computes package.json metadata completeness ratio across manifests', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-meta-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages', 'full'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages', 'minimal'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
        name: 'root',
        private: true,
        type: 'module',
        engines: { node: '>=22' },
      }));
      fs.writeFileSync(path.join(dir, 'packages', 'full', 'package.json'), JSON.stringify({
        name: '@acme/full',
        type: 'module',
        sideEffects: false,
        exports: { '.': './dist/index.js', './package.json': './package.json' },
        engines: { node: '>=22' },
        packageManager: 'npm@10.9.0',
        repository: 'https://example.invalid/repo.git',
        homepage: 'https://example.invalid',
        bugs: 'https://example.invalid/issues',
      }));
      fs.writeFileSync(path.join(dir, 'packages', 'minimal', 'package.json'), JSON.stringify({ name: '@acme/minimal' }));

      const dirs = discoverRepoPackageDirs(dir, new Set(['node_modules', 'dist', '.git']));
      assert.equal(dirs.length, 3);

      const meta = collectPackageMetadataCompleteness(dirs);
      assert.equal(meta.manifestsScanned, 3);
      assert.equal(meta.totalChecks, 24);
      assert.equal(meta.passedChecks, 10);
      assert.equal(meta.completenessRatio, Number((10 / 24).toFixed(4)));
      assert.equal(meta.fieldHits.typeModule, 2);
      assert.equal(meta.fieldHits.packageJsonExport, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
