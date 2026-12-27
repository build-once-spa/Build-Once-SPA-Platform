import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import { createGitHubAppTokenProvider } from '../githubAppAuth.ts';

describe('createGitHubAppTokenProvider', () => {
  it('mints and caches installation tokens and rejects invalid slugs', async () => {
    const { privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    let tokenCalls = 0;
    const provider = createGitHubAppTokenProvider({
      appId: '12345',
      privateKeyPem: privateKey,
      apiBaseUrl: 'https://api.example.test',
      nowMs: () => 1_700_000_000_000,
      fetchImpl: async (url) => {
        if (url.endsWith('/installation')) return new Response(JSON.stringify({ id: 99 }), { status: 200 });
        if (url.endsWith('/access_tokens')) {
          tokenCalls += 1;
          return new Response(JSON.stringify({ token: 'ghs_test_tok', expires_at: new Date(1_700_003_600_000).toISOString() }), { status: 201 });
        }
        return new Response('', { status: 404 });
      },
    });

    assert.equal(await provider('acme/web'), 'ghs_test_tok');
    assert.equal(await provider('acme/api'), 'ghs_test_tok');
    assert.equal(tokenCalls, 1);

    await assert.rejects(() => provider('acme/'), /Invalid repository slug/);
  });
});
