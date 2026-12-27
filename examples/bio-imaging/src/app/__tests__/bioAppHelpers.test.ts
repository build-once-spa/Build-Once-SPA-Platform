import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createDefaultSliceSettings,
  createInitialBioProof,
  fetchBioVersionSha,
} from '../bioAppHelpers.ts';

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
});
