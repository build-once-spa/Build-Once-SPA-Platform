import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { setupGitHubAppSecrets } from '../appSecretsSetup.ts';

describe('setupGitHubAppSecrets', () => {
  it('validates PEM, enforces mutually exclusive cleanup/vault flags, and uploads secrets via setSecret', () => {
    const { privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-sec-setup-'));
    try {
      const pemPath = path.join(dir, 'app.pem');
      fs.writeFileSync(pemPath, privateKey);

      assert.throws(
        () => setupGitHubAppSecrets({
          appId: '12',
          pemPath,
          orgs: ['acme'],
          moveToVault: true,
          cleanupPem: true,
        }),
        /Cannot combine --vault and --cleanup-pem/,
      );

      const uploaded: string[] = [];
      const res = setupGitHubAppSecrets({
        appId: '12',
        pemPath,
        orgs: ['acme'],
        repos: ['acme/web'],
        setSecret: (t) => uploaded.push(`${t.scope}:${t.target}:${t.secretName}`),
      });

      assert.equal(res.ok, true);
      assert.equal(uploaded.length, 4);
      assert.equal(res.pemDisposition, 'kept');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
