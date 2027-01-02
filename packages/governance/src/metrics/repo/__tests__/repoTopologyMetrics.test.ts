import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { collectRepoTopologyMetrics } from '../repoTopologyMetrics.ts';

describe('repoTopologyMetrics', () => {
  it('captures workspace wave depth, edges, cycles, barrels, and placement hits', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-topo-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages', 'core', 'src', 'orphan'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages', 'app', 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages', 'core', 'package.json'), JSON.stringify({ name: '@acme/core', exports: { '.': './src/index.ts' } }));
      fs.writeFileSync(path.join(dir, 'packages', 'core', 'src', 'index.ts'), "export { core } from './core.ts';\n");
      fs.writeFileSync(path.join(dir, 'packages', 'core', 'src', 'core.ts'), "export const core = 1;\n");
      fs.writeFileSync(path.join(dir, 'packages', 'core', 'src', 'orphan', 'leaf.ts'), "export const leaf = 2;\n");
      fs.writeFileSync(path.join(dir, 'packages', 'core', 'src', 'orphan', 'index.ts'), "export { leaf } from './leaf.ts';\n");
      fs.writeFileSync(path.join(dir, 'packages', 'app', 'package.json'), JSON.stringify({
        name: '@acme/app',
        dependencies: { '@acme/core': '1.0.0' },
        exports: { '.': './src/index.ts' },
      }));
      fs.writeFileSync(path.join(dir, 'packages', 'app', 'src', 'index.ts'), "import { core } from '@acme/core';\nexport const app = core;\n");

      const files = collectTsFiles(dir, new Set(['node_modules', 'dist', '.git']));
      const topo = await collectRepoTopologyMetrics(ts, dir, files, ['node_modules', 'dist', '.git']);

      assert.equal(topo.workspacePackageCount, 2);
      assert.equal(topo.maxWaveDepth, 2);
      assert.equal(topo.avgWaveDepth, 1.5);
      assert.equal(topo.dependencyEdges, 1);
      assert.equal(topo.cycleCount, 0);
      assert.equal(topo.internalBarrelCount, 1);
      assert.ok(topo.placement.islands >= 1);
      assert.equal(topo.placement.total, topo.placement.lifecycle + topo.placement.islands + topo.placement.gravity);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
