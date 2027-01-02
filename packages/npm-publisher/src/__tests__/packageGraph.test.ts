import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { discoverPublishablePackages, topologicalSortPackages } from '../packageGraph.ts';

describe('npm-publisher packageGraph', () => {
  it('discovers non-private packages and topologically orders internal dependencies', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-graph-'));
    try {
      await fs.mkdir(path.join(root, 'a'), { recursive: true });
      await fs.mkdir(path.join(root, 'b'), { recursive: true });
      await fs.mkdir(path.join(root, 'priv'), { recursive: true });
      await fs.writeFile(path.join(root, 'a/package.json'), JSON.stringify({ name: '@o/a', version: '1.0.0' }));
      await fs.writeFile(path.join(root, 'b/package.json'), JSON.stringify({
        name: '@o/b', version: '1.0.0', dependencies: { '@o/a': '^1.0.0' },
      }));
      await fs.writeFile(path.join(root, 'priv/package.json'), JSON.stringify({ name: '@o/priv', private: true }));

      const discovered = await discoverPublishablePackages(root);
      assert.deepEqual(discovered.map((p) => p.name), ['@o/a', '@o/b']);

      const sorted = topologicalSortPackages(discovered);
      assert.deepEqual(sorted.map((p) => p.name), ['@o/a', '@o/b']);

      assert.throws(
        () => topologicalSortPackages([
          {
            name: 'x',
            version: '1.0.0',
            dir: root,
            manifestPath: '',
            manifest: {},
            internalDependencies: ['y'],
          },
          {
            name: 'y',
            version: '1.0.0',
            dir: root,
            manifestPath: '',
            manifest: {},
            internalDependencies: ['x'],
          },
        ]),
        /Circular dependency/,
      );
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
