import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { createGitHubAppJwt, normalizePrivateKeyPem, requestAppJson } from '../githubAppJwt.ts';

describe('githubAppJwt', () => {
  it('normalizes escaped newlines and signs valid RS256 JWTs', () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    const escaped = privateKey.replace(/\n/g, '\\n');
    assert.equal(normalizePrivateKeyPem(escaped).includes('\n'), true);

    const jwt = createGitHubAppJwt('987', escaped, 1700000000);
    const parts = jwt.split('.');
    assert.equal(parts.length, 3);
    const ok = crypto.createVerify('RSA-SHA256').update(`${parts[0]}.${parts[1]}`).verify(publicKey, Buffer.from(parts[2] ?? '', 'base64url'));
    assert.equal(ok, true);

    assert.throws(() => createGitHubAppJwt('', privateKey), /App ID/);
    assert.throws(() => createGitHubAppJwt('987', 'not-a-key'), /valid PEM/);
  });

  it('parses JSON in requestAppJson and throws on HTTP failure', async () => {
    const ok = await requestAppJson(
      async () => new Response(JSON.stringify({ id: 1 }), { status: 200 }),
      'https://api.example.test',
      5000,
      'GET',
      '/app',
      'jwt',
    );
    assert.deepEqual(ok, { id: 1 });

    await assert.rejects(
      () => requestAppJson(async () => new Response('denied', { status: 401 }), 'https://api.example.test', 5000, 'GET', '/app', 'jwt'),
      /failed \(401\)/,
    );
  });
});
