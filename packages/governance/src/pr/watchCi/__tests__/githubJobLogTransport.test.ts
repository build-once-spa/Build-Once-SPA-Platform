import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractJobIdFromDetailsUrl, fetchFailedJobLogTail } from '../githubJobLogTransport.ts';

describe('pr/watchCi/githubJobLogTransport', () => {
  it('extracts job IDs from GitHub Actions detailsUrl formats', () => {
    assert.equal(extractJobIdFromDetailsUrl('https://github.com/acme/web/actions/runs/10/job/987654'), '987654');
    assert.equal(extractJobIdFromDetailsUrl('https://github.com/acme/web/jobs/12345'), '12345');
    assert.equal(extractJobIdFromDetailsUrl('https://example.com/other'), undefined);
  });

  it('fetches trailing lines and falls back to empty array on HTTP or network errors', async () => {
    const tail = await fetchFailedJobLogTail({
      apiBase: 'https://api.github.test',
      owner: 'acme',
      repo: 'web',
      jobId: '987654',
      tailLines: 2,
      token: 'tok',
      fetchImpl: async () => new Response('a\nb\nc\nd\n', { status: 200 }),
    });
    assert.deepEqual(tail, ['c', 'd']);

    const notFound = await fetchFailedJobLogTail({
      apiBase: 'https://api.github.test',
      owner: 'acme',
      repo: 'web',
      jobId: '000',
      tailLines: 2,
      fetchImpl: async () => new Response('Not Found', { status: 404 }),
    });
    assert.deepEqual(notFound, []);

    const networkErr = await fetchFailedJobLogTail({
      apiBase: 'https://api.github.test',
      owner: 'acme',
      repo: 'web',
      jobId: '000',
      tailLines: 2,
      fetchImpl: async () => { throw new Error('network down'); },
    });
    assert.deepEqual(networkErr, []);
  });
});
