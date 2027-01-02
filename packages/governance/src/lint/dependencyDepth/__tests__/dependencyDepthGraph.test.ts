import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_DEPENDENCY_DEPTH_CONFIG } from '#config/defaults/lintDefaults.ts';
import {
  computeCriticalPath,
  findDependencyCycles,
  readWorkspacePackageNodes,
} from '../dependencyDepthGraph.ts';

describe('dependencyDepthGraph', () => {
  it('reads scoped packages and skips invalid or out-of-scope manifests', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-dep-graph-'));
    try {
      await fs.mkdir(path.join(dir, 'packages', 'core'), { recursive: true });
      await fs.mkdir(path.join(dir, 'packages', 'other'), { recursive: true });
      await fs.mkdir(path.join(dir, 'packages', 'broken'), { recursive: true });
      await fs.writeFile(
        path.join(dir, 'packages', 'core', 'package.json'),
        JSON.stringify({
          name: '@acme/core',
          dependencies: { '@acme/base': '1.0.0' },
          peerDependencies: { '@acme/peer': '1.0.0' },
        }),
      );
      await fs.writeFile(path.join(dir, 'packages', 'other', 'package.json'), JSON.stringify({ name: '@other/pkg' }));
      await fs.writeFile(path.join(dir, 'packages', 'broken', 'package.json'), '{bad json');

      const scoped = readWorkspacePackageNodes(dir, { ...DEFAULT_DEPENDENCY_DEPTH_CONFIG, scope: '@acme' });
      assert.equal(scoped.length, 1);
      assert.equal(scoped[0]?.name, '@acme/core');
      assert.deepEqual([...(scoped[0]?.rawDeps ?? [])].sort(), ['@acme/base', '@acme/peer']);

      const missing = readWorkspacePackageNodes(dir, { ...DEFAULT_DEPENDENCY_DEPTH_CONFIG, packagesDir: 'missing' });
      assert.deepEqual(missing, []);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('finds canonical cycles and computes criticalPath excluding excluded packages', () => {
    const deps = new Map<string, readonly string[]>([
      ['@acme/a', ['@acme/b']],
      ['@acme/b', ['@acme/a']],
    ]);
    assert.deepEqual(findDependencyCycles(deps, new Set(['@acme/a', '@acme/b'])), ['@acme/a -> @acme/b -> @acme/a']);

    const dagDeps = new Map<string, readonly string[]>([
      ['base', []],
      ['mid', ['base']],
      ['app', ['mid']],
      ['all', ['base', 'mid', 'app']],
    ]);
    const pathOut = computeCriticalPath([
      ['base'],
      ['mid'],
      ['app'],
      ['all'],
    ], dagDeps, new Set(['all']));
    assert.deepEqual(pathOut, ['base', 'mid', 'app']);
  });
});
