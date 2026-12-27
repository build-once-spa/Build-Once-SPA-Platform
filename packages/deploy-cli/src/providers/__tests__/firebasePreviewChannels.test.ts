import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPreviewChannelOps } from '../firebasePreviewChannels.ts';
import { FirebaseHostingApiError } from '../firebaseRestSupport.ts';

describe('deploy-cli providers firebasePreviewChannels', () => {
  it('lists paginated channels and evicts stale closed-PR channels on quota exhaustion', async () => {
    const deleted: string[] = [];
    let postAttempt = 0;

    const ops = createPreviewChannelOps(async (method, endpoint) => {
      if (method === 'POST') {
        postAttempt += 1;
        if (postAttempt === 1) throw new FirebaseHostingApiError('quota', 429, 'RESOURCE_EXHAUSTED');
        return { name: 'sites/s/channels/pr-20', url: 'https://s--pr-20.web.app' };
      }
      if (method === 'GET') {
        return {
          channels: [
            { name: 'sites/s/channels/pr-5', createTime: '2026-01-01T00:00:00Z' },
            { name: 'sites/s/channels/pr-10', createTime: '2026-01-02T00:00:00Z' },
          ],
        };
      }
      if (method === 'DELETE') {
        deleted.push(endpoint);
        return {};
      }
      return {};
    });

    const res = await ops.ensurePreviewChannel('s', 'pr-20', 3600, { openPrNumbers: [10] });
    assert.deepEqual(res.evictedChannelIds, ['pr-5']);
    assert.equal(deleted.length, 1);
  });
});
