import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildPublishPlan, rewriteFileDepsForPublish } from '../publishPlanner.ts';

describe('npm-publisher publishPlanner', () => {
  it('rewrites file: dependencies to semver ranges and skips already-published versions', async () => {
    const rewritten = rewriteFileDepsForPublish(
      { dependencies: { '@o/a': 'file:../a', ext: '^1.0.0' }, peerDependencies: { '@o/a': 'file:../a' } },
      { '@o/a': '2.3.4' },
    );
    assert.equal(rewritten.dependencies?.['@o/a'], '^2.3.4');
    assert.equal(rewritten.dependencies?.['ext'], '^1.0.0');
    assert.equal(rewritten.peerDependencies?.['@o/a'], '^2.3.4');

    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-plan-'));
    try {
      await fs.mkdir(path.join(root, 'pkg'), { recursive: true });
      await fs.writeFile(path.join(root, 'pkg/index.js'), '');
      await fs.writeFile(path.join(root, 'pkg/package.json'), JSON.stringify({
        name: '@o/pkg', version: '1.0.0', license: 'MIT', main: './index.js',
      }));

      const plan = await buildPublishPlan({
        packagesDir: root,
        registryUrl: 'https://registry.example.com',
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({ versions: { '1.0.0': {} } }),
        }),
      });
      assert.equal(plan.ok, true);
      assert.equal(plan.counts.skipExisting, 1);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
