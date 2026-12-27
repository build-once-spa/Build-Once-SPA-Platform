import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialPnlFilter,
  createInitialPnlProof,
  fetchPnlVersionSha,
} from '../pnlAppHelpers.ts';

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
});
