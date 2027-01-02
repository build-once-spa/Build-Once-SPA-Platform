import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_DEPENDENCY_DEPTH_CONFIG, DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { analyzeWorkspaceDependencyDepth, checkWorkspaceDependencyDepth } from '../dependencyDepthCheck.ts';
import { runRfcLint } from '../rfcLint.ts';

async function createTempWorkspace(
  packages: Record<string, { name: string; dependencies?: Record<string, string>; peerDependencies?: Record<string, string> }>,
): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-dep-depth-'));
  for (const [dir, manifest] of Object.entries(packages)) {
    const pkgDir = path.join(root, 'packages', dir);
    await fs.mkdir(pkgDir, { recursive: true });
    await fs.writeFile(path.join(pkgDir, 'package.json'), JSON.stringify(manifest));
  }
  return root;
}

describe('dependencyDepthCheck', () => {
  it('computes topological wave depths, fanIn/fanOut, criticalPath, and excludePackages', async () => {
    const root = await createTempWorkspace({
      core: { name: '@acme/core' },
      utils: { name: '@acme/utils', dependencies: { '@acme/core': '1.0.0' } },
      ui: { name: '@acme/ui', dependencies: { '@acme/utils': '1.0.0' } },
      app: { name: '@acme/app', dependencies: { '@acme/ui': '1.0.0', '@acme/core': '1.0.0' } },
      all: { name: '@acme/all', dependencies: { '@acme/app': '1.0.0', '@acme/ui': '1.0.0' } },
    });

    try {
      const report = analyzeWorkspaceDependencyDepth(root, {
        mode: 'error',
        warnDepth: 2,
        maxDepth: 3,
        excludePackages: ['@acme/all'],
      });

      assert.equal(report.internalEdges, 6);
      assert.equal(report.waveCount, 5);
      assert.equal(report.maxDepth, 5);
      assert.equal(report.maxIncludedDepth, 4);
      assert.deepEqual(report.criticalPath, ['@acme/core', '@acme/utils', '@acme/ui', '@acme/app']);
      assert.deepEqual(report.cycles, []);

      const core = report.packages.find((p) => p.name === '@acme/core');
      const all = report.packages.find((p) => p.name === '@acme/all');
      assert.equal(core?.depth, 1);
      assert.equal(core?.fanIn, 2);
      assert.equal(core?.fanOut, 0);
      assert.equal(all?.excluded, true);

      assert.equal(report.warnings.length, 1);
      assert.match(report.warnings[0] ?? '', /@acme\/ui.*warnDepth 2/);
      assert.equal(report.violations.length, 1);
      assert.match(report.violations[0] ?? '', /@acme\/app.*maxDepth 3/);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it('handles off, warn, error modes and cycles cleanly and integrates into runRfcLint', async () => {
    const root = await createTempWorkspace({
      a: { name: '@acme/a', dependencies: { '@acme/b': '1.0.0' } },
      b: { name: '@acme/b', dependencies: { '@acme/a': '1.0.0' } },
      leaf: { name: '@acme/leaf' },
      mid: { name: '@acme/mid', dependencies: { '@acme/leaf': '1.0.0' } },
    });

    try {
      assert.deepEqual(checkWorkspaceDependencyDepth(root, DEFAULT_DEPENDENCY_DEPTH_CONFIG), {
        warnings: [],
        violations: [],
      });

      const warnRes = checkWorkspaceDependencyDepth(root, {
        ...DEFAULT_DEPENDENCY_DEPTH_CONFIG,
        mode: 'warn',
        warnDepth: 1,
      });
      assert.equal(warnRes.violations.length, 0);
      assert.ok(warnRes.warnings.some((w) => w.includes('cycle detected')));
      assert.ok(warnRes.warnings.some((w) => w.includes('@acme/mid') && w.includes('warnDepth 1')));

      const errRes = checkWorkspaceDependencyDepth(root, {
        ...DEFAULT_DEPENDENCY_DEPTH_CONFIG,
        mode: 'error',
        warnDepth: 1,
        maxDepth: 2,
      });
      assert.ok(errRes.violations.some((v) => v.includes('cycle detected')));

      const lintFail = await runRfcLint({
        rootDir: root,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          dependencyDepth: {
            ...DEFAULT_DEPENDENCY_DEPTH_CONFIG,
            mode: 'error',
            warnDepth: 1,
            maxDepth: 2,
          },
        },
      });
      assert.equal(lintFail.ok, false);
      assert.ok(lintFail.violations.some((v) => v.includes('RFC-001-DEPENDENCY-DEPTH')));
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
