import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { syncChangesetPreview } from '../previewSync.ts';

describe('syncChangesetPreview', () => {
  it('supports dry-run mode without HTTP calls and dispatches to GitLab/GitHub providers', async () => {
    const dry = await syncChangesetPreview({
      target: {
        provider: 'github-pr',
        owner: 'acme',
        repo: 'web',
        number: 5,
      },
      previewUrl: 'https://preview.test/',
      manifestUrl: 'https://preview.test/version.json',
      commitSha: 'abcdef123456',
      dryRun: true,
    });
    assert.equal(dry.commentAction, 'dry-run');
    assert.equal(dry.bodyUpdated, false);
    assert.match(dry.commentBody, /https:\/\/preview\.test\//);

    const glRes = await syncChangesetPreview({
      target: { provider: 'gitlab-mr', projectPath: 'group/web', iid: 3 },
      previewUrl: 'https://preview.test/',
      manifestUrl: 'https://preview.test/version.json',
      commitSha: 'abcdef123456',
      updateBody: false,
      fetchImpl: async (url, init) => {
        if (init?.method === 'GET' && url.includes('/notes')) return new Response('[]', { status: 200 });
        if (init?.method === 'POST' && url.includes('/notes')) return new Response('{}', { status: 201 });
        return new Response('', { status: 404 });
      },
    });
    assert.equal(glRes.commentAction, 'created');
  });
});
