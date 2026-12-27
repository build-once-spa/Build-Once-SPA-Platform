import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ensureDeliveryLabel,
  githubRequest,
  parseGithubComments,
  parseGithubIssueMeta,
} from '../deliveryGithubClient.ts';

describe('deliveryGithubClient', () => {
  it('parses issue state/labels, comments, and throws when label creation fails', async () => {
    assert.deepEqual(parseGithubIssueMeta({ state: 'closed', labels: ['a', { name: 'b' }] }), {
      state: 'closed',
      labelNames: ['a', 'b'],
    });
    assert.deepEqual(parseGithubComments([{ id: 7, body: 'hello' }]), [{ id: '7', body: 'hello' }]);

    const res = await githubRequest(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }), 'https://api.example.test/x', 'GET', 'tok', 5000);
    assert.equal(res.status, 200);

    await ensureDeliveryLabel(async () => new Response('{}', { status: 422 }), 'https://api.example.test/repos/a/b', 'tok', 5000, 'delivery:in-progress');
    await assert.rejects(
      () => ensureDeliveryLabel(async () => new Response('{}', { status: 500 }), 'https://api.example.test/repos/a/b', 'tok', 5000, 'delivery:in-progress'),
      /Failed to ensure label/,
    );
  });
});
