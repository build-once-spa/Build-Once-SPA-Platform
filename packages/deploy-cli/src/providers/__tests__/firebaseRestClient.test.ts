import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFirebaseHostingRestClient } from '../firebaseRestClient.ts';
import { FirebaseHostingApiError } from '../firebaseRestSupport.ts';

describe('deploy-cli providers firebaseRestClient', () => {
  it('sends Bearer authorization and surfaces structured FirebaseHostingApiError on failure', async () => {
    let seenAuth = '';
    const client = createFirebaseHostingRestClient({
      apiBaseUrl: 'https://fb.local/',
      accessToken: 'wif-tok',
      fetchImpl: async (_url, init) => {
        seenAuth = init?.headers?.['Authorization'] ?? '';
        return { ok: false, status: 403, text: async () => 'forbidden' };
      },
    });

    await assert.rejects(
      () => client.deletePreviewChannel('demo', 'pr-1'),
      (err: unknown) => err instanceof FirebaseHostingApiError && err.status === 403,
    );
    assert.equal(seenAuth, 'Bearer wif-tok');
  });
});
