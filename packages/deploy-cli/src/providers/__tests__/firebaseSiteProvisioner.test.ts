import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ensureFirebaseHostingSite } from '../firebaseSiteProvisioner.ts';

describe('deploy-cli providers firebaseSiteProvisioner', () => {
  it('returns existing site or provisions on 404 and validates required IDs', async () => {
    await assert.rejects(() => ensureFirebaseHostingSite({ projectId: ' ', siteId: 's' }), /non-empty/);

    const existing = await ensureFirebaseHostingSite({
      projectId: 'p1',
      siteId: 's1',
      apiBaseUrl: 'https://fb.local',
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ defaultUrl: 'https://s1.web.app' }),
      }),
    });
    assert.equal(existing.created, false);
    assert.equal(existing.defaultUrl, 'https://s1.web.app');

    let step = 0;
    const created = await ensureFirebaseHostingSite({
      projectId: 'p1',
      siteId: 's2',
      apiBaseUrl: 'https://fb.local',
      fetchImpl: async () => {
        step += 1;
        if (step === 1) return { ok: false, status: 404, text: async () => '' };
        return { ok: true, status: 200, text: async () => '' };
      },
    });
    assert.equal(created.created, true);
    assert.equal(created.defaultUrl, 'https://s2.web.app');
  });
});
