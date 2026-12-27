import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialPortalProof,
  detectInitialMount,
  fetchPortalVersionSha,
  getDefaultMount,
} from '../portalAppHelpers.ts';

describe('examples/clinical-portal portalAppHelpers', () => {
  it('detects mount from pathname, creates initial proof, and handles version.json fetch', async () => {
    const def = getDefaultMount();
    assert.equal(detectInitialMount('/unknown').id, def.id);
    assert.equal(detectInitialMount('/clinic-west/cases').id, 'clinic-west');

    const proof = createInitialPortalProof('/hospital-north/');
    assert.equal(proof.status, 'running');
    assert.equal(proof.liveUrl, '/hospital-north/assets/clinical-portal.js');

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ commitSha: 'abcdef123456', releaseId: 'rel-1' }), { status: 200 });
    try {
      const resolved = await new Promise<string>((resolve) => {
        fetchPortalVersionSha('/', resolve);
      });
      assert.equal(resolved, 'abcdef12 (rel-1)');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
