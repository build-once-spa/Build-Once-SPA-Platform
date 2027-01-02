import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  dispatchGovernanceCli,
  findLatestPemFile,
  setupGitHubAppSecrets,
  type SecretTarget,
} from '../index.ts';

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

describe('setupGitHubAppSecrets & setup-app-secrets CLI', () => {
  it('should discover PEM, validate RS256 signing, upload secrets, and relocate key to 0600 vault when --vault is set', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-pem-'));
    const vaultDir = path.join(tmpDir, 'vault');
    const downloadsDir = path.join(tmpDir, 'downloads');
    fs.mkdirSync(downloadsDir);

    try {
      const pemFile = path.join(downloadsDir, 'governance-bot.2026-12-17.private-key.pem');
      fs.writeFileSync(pemFile, privateKey, 'utf8');
      assert.equal(findLatestPemFile([vaultDir, downloadsDir]), pemFile);

      const uploaded: Array<{ target: SecretTarget; value: string }> = [];
      const res = setupGitHubAppSecrets({
        appId: '998877',
        vaultDir,
        pemSearchDirs: [vaultDir, downloadsDir],
        orgs: ['org-a', 'org-b'],
        repos: ['user/repo-1'],
        moveToVault: true,
        setSecret: (target, value) => uploaded.push({ target, value }),
      });

      assert.equal(res.ok, true);
      assert.equal(res.pemDisposition, 'vaulted');
      assert.equal(fs.existsSync(pemFile), false, 'Original Downloads PEM should be removed after vaulting');
      assert.equal(fs.existsSync(res.pemPath), true, 'Vaulted PEM should exist in 0700 vault');
      assert.equal(fs.statSync(res.pemPath).mode & 0o777, 0o600);
      assert.equal(uploaded.length, 6);
      assert.equal(uploaded[0]?.value, '998877');
      assert.equal(uploaded[5]?.value, privateKey);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('should delete local PEM after upload when --cleanup-pem is set and reject conflicting flags', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-pem-clean-'));
    try {
      const pemFile = path.join(tmpDir, 'temp.pem');
      const badPem = path.join(tmpDir, 'bad.pem');
      fs.writeFileSync(pemFile, privateKey, 'utf8');
      fs.writeFileSync(badPem, 'not-a-valid-key', 'utf8');

      assert.throws(() => setupGitHubAppSecrets({
        appId: '1',
        pemPath: badPem,
        orgs: ['a'],
      }), /PEM/);
      assert.throws(
        () => setupGitHubAppSecrets({
          appId: '1',
          pemPath: pemFile,
          orgs: ['a'],
          moveToVault: true,
          cleanupPem: true,
        }),
        /Cannot combine/,
      );

      const cleaned = setupGitHubAppSecrets({
        appId: '12345',
        pemPath: pemFile,
        orgs: ['org-a'],
        cleanupPem: true,
        setSecret: () => undefined,
      });
      assert.equal(cleaned.pemDisposition, 'deleted');
      assert.equal(fs.existsSync(pemFile), false);

      const missing = await dispatchGovernanceCli(['setup-app-secrets']);
      assert.equal(missing.ok, false);
      assert.equal(missing.statusCode, 400);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
