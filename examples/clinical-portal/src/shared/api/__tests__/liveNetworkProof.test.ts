import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runLiveBuildOnceProbe } from '../liveNetworkProof.ts';

describe('examples/clinical-portal liveNetworkProof', () => {
  it('compares failed root asset fetch against live SHA-256 verified bundle', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input: string | URL | Request): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith('/assets/')) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response('export const bundle = true;', { status: 200 });
    };

    try {
      const proof = await runLiveBuildOnceProbe('/hospital-north/', '/assets/clinical-portal.js', 'assets/clinical-portal.js');
      assert.equal(proof.status, 'verified');
      assert.equal(proof.brokenHttpStatus, '404 Not Found');
      assert.equal(proof.liveHttpStatus, '200 OK');
      assert.ok(proof.liveBytes > 0);
      assert.equal(proof.liveSha256.length, 16);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
