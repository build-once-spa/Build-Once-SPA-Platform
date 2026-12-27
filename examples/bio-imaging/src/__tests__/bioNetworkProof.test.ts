import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runBioNetworkProbe } from '../bioNetworkProof.ts';

describe('examples/bio-imaging bioNetworkProof', () => {
  it('measures broken root path vs live subpath bundle and computes SHA-256 digest', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = String(url);
      if (u === '/assets/bio-imaging.js') return new Response('missing', { status: 404 });
      return new Response('console.log("bio")', { status: 200 });
    }) as typeof fetch;

    try {
      const proof = await runBioNetworkProbe('/bio');
      assert.equal(proof.brokenHttpStatus, 'HTTP 404 Not Found');
      assert.equal(proof.liveUrl, '/bio/assets/bio-imaging.js');
      assert.equal(proof.liveHttpStatus, 'HTTP 200 OK');
      assert.ok(proof.liveBytes > 0);
      assert.equal(proof.liveSha256.length, 16);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
