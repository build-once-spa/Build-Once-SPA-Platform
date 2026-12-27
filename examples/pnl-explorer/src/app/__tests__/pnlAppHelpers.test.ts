import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyPnlNetworkProofDom,
  applyPnlVersionShaDom,
  createInitialPnlFilter,
  createInitialPnlProof,
  fetchPnlVersionSha,
  loadPnlLiveProof,
} from '../pnlAppHelpers.ts';

function makeRoot() {
  const nodes = new Map<string, { textContent: string | null }>([
    ['#pnl-proof-broken', { textContent: '' }],
    ['#pnl-proof-live', { textContent: '' }],
    ['#pnl-version-sha', { textContent: '' }],
  ]);
  return { nodes, root: { querySelector: (selector: string) => nodes.get(selector) ?? null } };
}

describe('examples/pnl-explorer pnlAppHelpers', () => {
  it('creates initial filter, initial proof, and fetches stamped version.json', async () => {
    const filter = createInitialPnlFilter();
    assert.equal(filter.region, 'ALL');
    assert.equal(filter.sortKey, 'tickId');

    const proof = createInitialPnlProof('/finance/');
    assert.equal(proof.liveUrl, '/finance/assets/pnl-explorer.js');

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ commitSha: '9988776655', releaseId: 'quant-2' }), { status: 200 });
    try {
      const sha = await new Promise<string>((resolve) => {
        fetchPnlVersionSha('/finance/', resolve);
      });
      assert.equal(sha, '99887766 (quant-2)');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('updates proof cards and version SHA in place and loads live proof asynchronously', async () => {
    const { nodes, root } = makeRoot();
    applyPnlNetworkProofDom(root, {
      brokenUrl: '/assets/pnl-explorer.js',
      brokenHttpStatus: '404 Not Found',
      liveUrl: '/finance/assets/pnl-explorer.js',
      liveHttpStatus: '200 OK',
      liveBytes: 2048,
      liveSha256: '0011223344556677',
    });
    assert.equal(nodes.get('#pnl-proof-broken')?.textContent, 'fetch("/assets/pnl-explorer.js") → 404 Not Found');
    assert.equal(nodes.get('#pnl-proof-live')?.textContent?.includes('2.0 KB · SHA-256: 0011223344556677'), true);
    applyPnlVersionShaDom(root, 'abc12345 (rel)');
    assert.equal(nodes.get('#pnl-version-sha')?.textContent, 'abc12345 (rel)');

    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('version.json')) {
        return new Response(JSON.stringify({ commitSha: 'fedcba987654', releaseId: 'pnl-9' }), { status: 200 });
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
        loadPnlLiveProof(
          root,
          '/finance',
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
      assert.equal(loaded.version, 'fedcba98 (pnl-9)');
      assert.equal(nodes.get('#pnl-version-sha')?.textContent, 'fedcba98 (pnl-9)');
      assert.ok(nodes.get('#pnl-proof-live')?.textContent?.includes('SHA-256:'));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
