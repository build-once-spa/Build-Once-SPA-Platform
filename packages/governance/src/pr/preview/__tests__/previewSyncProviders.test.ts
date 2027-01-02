import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { syncGitHubPreview, syncGitLabPreview } from '../previewSyncProviders.ts';

describe('previewSyncProviders', () => {
  it('updates existing GitHub comment and falls back to fallbackToken on 403 PR body PATCH', async () => {
    let authPatch: string[] = [];
    const res = await syncGitHubPreview(
      {
        target: {
          provider: 'github-pr',
          owner: 'acme',
          repo: 'web',
          number: 7,
        },
        previewUrl: 'https://pr-7.example.test/',
        manifestUrl: 'https://pr-7.example.test/version.json',
        commitSha: '12345678',
        token: 'primary',
        fallbackToken: 'fallback',
        fetchImpl: async (url, init) => {
          const auth = ((init?.headers ?? {}) as Record<string, string>)['Authorization'] ?? '';
          if (url.includes('/issues/7/comments')) {
            return new Response(JSON.stringify([{ id: 55, body: '<!-- m --> old' }]), { status: 200 });
          }
          if (url.includes('/issues/comments/55') && init?.method === 'PATCH') {
            return new Response('{}', { status: 200 });
          }
          if (url.endsWith('/pulls/7') && init?.method === 'GET') {
            return new Response(JSON.stringify({ body: '## Testing Instructions\n1. Check.' }), { status: 200 });
          }
          if (url.endsWith('/pulls/7') && init?.method === 'PATCH') {
            authPatch.push(auth);
            return auth === 'Bearer primary'
              ? new Response('forbidden', { status: 403 })
              : new Response('{}', { status: 200 });
          }
          return new Response('', { status: 404 });
        },
      },
      {
        provider: 'github-pr',
        owner: 'acme',
        repo: 'web',
        number: 7,
      },
      '<!-- m --> new',
      '<!-- m -->',
    );

    assert.equal(res.commentAction, 'updated');
    assert.equal(res.bodyUpdated, true);
    assert.deepEqual(authPatch, ['Bearer primary', 'Bearer fallback']);
  });

  it('returns warning if GitLab MR description PUT fails after note upsert', async () => {
    const res = await syncGitLabPreview(
      {
        target: { provider: 'gitlab-mr', projectPath: 'grp/app', iid: 4 },
        previewUrl: 'https://mr-4.example.test/',
        manifestUrl: 'https://mr-4.example.test/version.json',
        commitSha: '12345678',
        token: 'gl-tok',
        fetchImpl: async (url, init) => {
          if (url.includes('/notes') && init?.method === 'GET') return new Response('[]', { status: 200 });
          if (url.includes('/notes') && init?.method === 'POST') return new Response('{}', { status: 201 });
          if (url.endsWith('/merge_requests/4') && init?.method === 'GET') {
            return new Response(JSON.stringify({ description: '## Testing Instructions\n1. Check.' }), { status: 200 });
          }
          return new Response('denied', { status: 403 });
        },
      },
      { provider: 'gitlab-mr', projectPath: 'grp/app', iid: 4 },
      '<!-- m --> body',
      '<!-- m -->',
    );

    assert.equal(res.commentAction, 'created');
    assert.equal(res.bodyUpdated, false);
    assert.match(res.warning ?? '', /PUT 403/);
  });
});
