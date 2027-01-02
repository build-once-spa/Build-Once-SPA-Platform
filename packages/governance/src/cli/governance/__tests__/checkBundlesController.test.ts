import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckBundles } from '../checkBundlesController.ts';

describe('handleCheckBundles', () => {
  it('validates CLI flags and returns compact pass output', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cli-bundle-'));
    try {
      await fs.mkdir(path.join(tmp, 'dist'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'dist', 'index.html'), '<script type="module" src="app.js"></script>');
      await fs.writeFile(path.join(tmp, 'dist', 'app.js'), 'export const ok = true;');

      const badMode = await handleCheckBundles({
        command: 'check-bundles', flags: { root: tmp, mode: 'bogus' }, cwd: tmp, services: createGovernanceServices(),
      });
      assert.equal(badMode.exitCode, 2);

      const passRes = await handleCheckBundles({
        command: 'check-bundles', flags: {
          root: tmp,
          compact: true,
          'max-eager-gzip-kb': '55',
        }, cwd: tmp, services: createGovernanceServices(),
      });
      assert.equal(passRes.ok, true);
      assert.match(passRes.rawText ?? '', /^PASS check-bundles:/);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
