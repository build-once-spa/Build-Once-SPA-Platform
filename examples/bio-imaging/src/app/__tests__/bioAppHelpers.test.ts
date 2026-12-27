import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyBioNetworkProofDom,
  applyBioVersionShaDom,
  createDefaultSliceSettings,
  createInitialBioProof,
  fetchBioVersionSha,
  loadBioLiveProof,
} from '../bioAppHelpers.ts';

function makeRoot() {
  const nodes = new Map<string, { textContent: string | null }>([
    ['#bio-proof-broken', { textContent: '' }],
    ['#bio-proof-live', { textContent: '' }],
    ['#bio-version-sha', { textContent: '' }],
  ]);
  return { nodes, root: { querySelector: (selector: string) => nodes.get(selector) ?? null } };
}

describe('examples/bio-imaging bioAppHelpers', () => {
  it('creates default slice settings, initial proof URLs, and fetches stamped version.json', async () => {
    const settings = createDefaultSliceSettings();
    assert.equal(settings.lut, 'viridis');

    const proof = createInitialBioProof('/bio');
    assert.equal(proof.brokenUrl, '/assets/bio-imaging.js');
    assert.equal(proof.liveUrl, '/bio/assets/bio-imaging.js');

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ commitSha: 'abcdef123456', releaseId: 'v1.0.0' }), { status: 200 })) as typeof fetch;
    try {
      const resolved = await new Promise<string>((resolve) => {
        fetchBioVersionSha('/bio', resolve);
      });
      assert.equal(resolved, 'abcdef12 (v1.0.0)');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('updates proof cards and version SHA in place and loads live proof asynchronously', async () => {
    const { nodes, root } = makeRoot();
    const proof = createInitialBioProof('/bio');
    applyBioNetworkProofDom(root, {
      ...proof,
      brokenHttpStatus: 'HTTP 404 Not Found',
      liveHttpStatus: 'HTTP 200 OK',
      liveBytes: 2048,
      liveSha256: 'deadbeef01234567',
    });
    assert.equal(nodes.get('#bio-proof-broken')?.textContent, 'fetch("/assets/bio-imaging.js") → HTTP 404 Not Found');
    assert.equal(nodes.get('#bio-proof-live')?.textContent?.includes('2.0 KB · SHA-256: deadbeef01234567'), true);
    applyBioVersionShaDom(root, 'abc12345 (rel)');
    assert.equal(nodes.get('#bio-version-sha')?.textContent, 'abc12345 (rel)');

    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('version.json')) {
        return new Response(JSON.stringify({ commitSha: 'fedcba987654', releaseId: 'bio-9' }), { status: 200 });
      }
      return new Response('bundle-bytes', { status: url.startsWith('/') ? 404 : 200 });
    }) as typeof fetch;
    try {
      const loaded = await new Promise<{ readonly sha: string; readonly version: string }>((resolve) => {
        let sha = '';
        let version = '';
        const settle = () => {
          if (sha && version) resolve({ sha, version });
        };
        loadBioLiveProof(
          root,
          '/bio',
          (nextProof) => {
            sha = nextProof.liveSha256;
            settle();
          },
          (nextVersion) => {
            version = nextVersion;
            settle();
          },
        );
      });
      assert.notEqual(loaded.sha, '');
      assert.equal(loaded.version, 'fedcba98 (bio-9)');
      assert.equal(nodes.get('#bio-version-sha')?.textContent, 'fedcba98 (bio-9)');
      assert.ok(nodes.get('#bio-proof-live')?.textContent?.includes('SHA-256:'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
