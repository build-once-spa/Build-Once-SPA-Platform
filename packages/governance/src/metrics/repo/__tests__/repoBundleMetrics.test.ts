import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectRepoBundleSpace, runTimedCommands } from '../repoBundleMetrics.ts';

describe('repoBundleMetrics', () => {
  it('measures dist raw/gzip bytes, optional pack tarballs, and timed commands', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-bundle-'));
    try {
      fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0' }));
      fs.writeFileSync(path.join(dir, 'dist', 'index.js'), 'export const hello = "world";\n'.repeat(10));

      const bundle = collectRepoBundleSpace(dir, [dir], {
        pack: true,
        packRunner: (pkgDir) => ({
          name: 'demo',
          dir: pkgDir,
          tarballBytes: 512,
          unpackedBytes: 1024,
          entryCount: 2,
        }),
      });

      assert.equal(bundle.distDirs.length, 1);
      assert.equal(bundle.totalDistFiles, 1);
      assert.ok(bundle.totalRawBytes > 0);
      assert.ok(bundle.totalGzipBytes > 0);
      assert.equal(bundle.totalTarballBytes, 512);
      assert.equal(bundle.totalTarballEntries, 2);

      const cmds = runTimedCommands(dir, ['node -e "process.exit(0)"', 'node -e "process.exit(2)"']);
      assert.equal(cmds.length, 2);
      assert.equal(cmds[0]?.ok, true);
      assert.equal(cmds[1]?.ok, false);
      assert.equal(cmds[1]?.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
