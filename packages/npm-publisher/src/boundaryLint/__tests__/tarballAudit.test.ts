import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { auditPackageTarball, DEFAULT_NPM_PACK_CACHE_DIR } from '../tarballAudit.ts';
import type { DiscoveredPackage } from '#npm-publisher/types';

describe('tarballAudit', () => {
  it('flags missing files, src in files, and leaked tarball files using injected runner', async () => {
    const seenArgs: string[][] = [];
    const pkg: DiscoveredPackage = {
      name: '@openclient/demo',
      version: '1.0.0',
      dir: '/tmp/demo',
      manifestPath: '/tmp/demo/package.json',
      manifest: {
        name: '@openclient/demo',
        version: '1.0.0',
        files: ['dist', 'src'],
      },
      internalDependencies: [],
    };

    const bad = await auditPackageTarball(pkg, {
      runner: async (_cmd, args) => {
        seenArgs.push([...args]);
        return {
          ok: true,
          code: 0,
          stderr: '',
          stdout: JSON.stringify([{
            unpackedSize: 4096,
            files: [
              { path: 'dist/index.js' },
              { path: 'src/index.ts' },
              { path: 'dist/__tests__/a.test.js' },
              { path: 'dist/a.js.map' },
              { path: 'tsconfig.tsbuildinfo' },
              { path: '.env.local' },
            ],
          }]),
        };
      },
    });

    assert.equal(bad.ok, false);
    assert.ok(seenArgs[0]?.includes(DEFAULT_NPM_PACK_CACHE_DIR));
    assert.equal(bad.leaks.length, 5);
    assert.ok(bad.errors.some((e) => e.includes('"files" must not include "src"')));

    const good = await auditPackageTarball(
      { ...pkg, manifest: { ...pkg.manifest, files: ['dist', '!dist/**/*.map'] } },
      {
        runner: async () => ({
          ok: true,
          code: 0,
          stderr: '',
          stdout: JSON.stringify([{ unpackedSize: 512, files: [{ path: 'dist/index.js' }, { path: 'package.json' }] }]),
        }),
      },
    );
    assert.equal(good.ok, true);
    assert.equal(good.leaks.length, 0);
    assert.equal(good.fileCount, 2);
  });
});
