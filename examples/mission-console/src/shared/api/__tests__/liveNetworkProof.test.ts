import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runMissionNetworkProbe } from '../liveNetworkProof.ts';

describe('examples/mission-console liveNetworkProof', () => {
  it('proves root path fails while resolved subpath bundle loads with SHA-256', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input: string | URL | Request): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === '/assets/mission-console.js') {
        return new Response('missing', { status: 404, statusText: 'Not Found' });
      }
      return new Response('mission console bytes', { status: 200, statusText: 'OK' });
    };

    try {
      const proof = await runMissionNetworkProbe('/dev-nipr/');
      assert.equal(proof.brokenHttpStatus, '404 Not Found');
      assert.equal(proof.liveHttpStatus, '200 OK');
      assert.ok(proof.liveBytes > 0);
      assert.equal(proof.liveSha256.length, 16);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
