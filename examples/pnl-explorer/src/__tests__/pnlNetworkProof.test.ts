import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runPnlNetworkProbe } from '../pnlNetworkProof.ts';

describe('examples/pnl-explorer pnlNetworkProof', () => {
  it('contrasts failed root /assets/ request against resolved subpath bundle SHA-256', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (input: string | URL | Request): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === '/assets/pnl-explorer.js') {
        return new Response('Not Found', { status: 404, statusText: 'Not Found' });
      }
      return new Response('pnl explorer bundle payload', { status: 200, statusText: 'OK' });
    };

    try {
      const proof = await runPnlNetworkProbe('/finance/');
      assert.equal(proof.brokenHttpStatus, '404 Not Found');
      assert.equal(proof.liveHttpStatus, '200 OK');
      assert.ok(proof.liveBytes > 0);
      assert.equal(proof.liveSha256.length, 16);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
