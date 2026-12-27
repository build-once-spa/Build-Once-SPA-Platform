import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { findLatestPemFile, getDefaultKeyVaultDir, relocateKeyToVault } from '../appSecretsPem.ts';

describe('appSecretsPem', () => {
  it('finds newest .pem file across ordered directories and relocates key into 0600/0700 vault', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pem-'));
    try {
      const dlDir = path.join(dir, 'downloads');
      const vaultDir = path.join(dir, 'vault');
      fs.mkdirSync(dlDir, { recursive: true });
      const pem = path.join(dlDir, 'app.pem');
      fs.writeFileSync(pem, 'KEYDATA');

      assert.equal(getDefaultKeyVaultDir('/home/dev'), path.join('/home/dev', '.config', 'build-once-spa', 'keys'));
      assert.equal(findLatestPemFile([vaultDir, dlDir]), pem);
      assert.equal(findLatestPemFile([path.join(dir, 'missing')]), null);

      const moved = relocateKeyToVault(pem, vaultDir, 'KEYDATA');
      assert.equal(fs.existsSync(pem), false);
      assert.equal(fs.readFileSync(moved, 'utf8'), 'KEYDATA');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
