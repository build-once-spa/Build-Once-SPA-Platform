import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { validatePackageForPublish } from '../packageValidation.ts';

describe('npm-publisher packageValidation', () => {
  it('validates semver, license, and entrypoints on disk', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-val-'));
    try {
      await fs.writeFile(path.join(dir, 'index.js'), '');
      await fs.writeFile(path.join(dir, 'index.d.ts'), '');

      const okErrors = await validatePackageForPublish({
        name: '@o/ok',
        version: '1.2.3-rc.1',
        dir,
        manifestPath: path.join(dir, 'package.json'),
        manifest: {
          name: '@o/ok',
          version: '1.2.3-rc.1',
          license: 'MIT',
          main: './index.js',
          types: './index.d.ts',
        },
        internalDependencies: [],
      });
      assert.deepEqual(okErrors, []);

      const badErrors = await validatePackageForPublish({
        name: '',
        version: 'bad',
        dir,
        manifestPath: path.join(dir, 'package.json'),
        manifest: { main: './missing.js', types: './missing.d.ts' },
        internalDependencies: [],
      });
      assert.equal(badErrors.length, 5);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
