import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { discoverDeliveryIssuesForGithub } from '../commitIssueDiscovery.ts';

describe('discoverDeliveryIssuesForGithub', () => {
  it('discovers deduplicated sorted issue numbers across commit, PRs, and pending-prod issues (ignoring PRs)', async () => {
    const nums = await discoverDeliveryIssuesForGithub({
      owner: 'acme', repo: 'web', fromCommitSha: 'abc123', includePendingProd: true, token: 't',
      apiBaseUrl: 'https://api.example.test',
      fetchImpl: async (url) => {
        if (url.endsWith('/commits/abc123')) return new Response(JSON.stringify({ commit: { message: 'feat: x\n\nCloses #12' } }), { status: 200 });
        if (url.endsWith('/commits/abc123/pulls')) return new Response(JSON.stringify([{ title: 'PR', body: 'Fixes #5, Closes #12' }]), { status: 200 });
        if (url.includes('/issues?')) {
          return new Response(JSON.stringify([
            { number: 30 },
            { number: 99, pull_request: {} },
          ]), { status: 200 });
        }
        return new Response('[]', { status: 200 });
      },
    });
    assert.deepEqual(nums, [5, 12, 30]);
  });
});
