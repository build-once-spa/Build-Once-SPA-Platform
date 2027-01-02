import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { evaluateBundleGate } from '../bundleGate.ts';

describe('evaluateBundleGate dist purity scanner', () => {
  it('fails closed on emitted test/mock artifacts and forbidden mock modules in bundle-manifest.json', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-dist-purity-'));
    try {
      const dist = path.join(dir, 'dist');
      await fs.mkdir(path.join(dist, 'assets'), { recursive: true });
      await fs.writeFile(path.join(dist, 'index.html'), '<script type="module" src="/assets/index.js"></script>');
      await fs.writeFile(path.join(dist, 'assets', 'index.js'), 'export const ok = 1;');
      await fs.writeFile(path.join(dist, 'assets', 'app.test.js'), 'export const leaked = 1;');
      await fs.writeFile(path.join(dist, 'mockServiceWorker.js'), 'self.addEventListener("fetch", () => {});');
      await fs.writeFile(
        path.join(dist, 'bundle-manifest.json'),
        JSON.stringify({
          entry: 'assets/index.js',
          chunks: [
            {
              fileName: 'assets/index.js',
              isEntry: true,
              moduleIds: ['src/index.ts', 'node_modules/msw/lib/core/index.mjs'],
            },
          ],
        }),
      );

      const blocked = await evaluateBundleGate({ rootDir: dir, mode: 'error' });
      assert.equal(blocked.ok, false);
      assert.ok(blocked.violations.some((v) => v.includes('assets/app.test.js')));
      assert.ok(blocked.violations.some((v) => v.includes('mockServiceWorker.js')));
      assert.ok(blocked.violations.some((v) => v.includes('node_modules/msw/lib/core/index.mjs')));

      const allowed = await evaluateBundleGate({
        rootDir: dir,
        mode: 'error',
        allowMockImports: true,
      });
      assert.equal(allowed.ok, true);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
