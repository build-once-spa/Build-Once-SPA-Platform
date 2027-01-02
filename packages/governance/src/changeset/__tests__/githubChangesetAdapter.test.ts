import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGitHubChangesetAdapter } from '../githubChangesetAdapter.ts';

describe('createGitHubChangesetAdapter', () => {
  it('fetches PR metadata and file diffs with dynamic getToken and normalized fields', async () => {
    const urlsSeen: string[] = [];
    let authSeen = '';
    const adapter = createGitHubChangesetAdapter({
      apiBaseUrl: 'https://api.example.test/',
      getToken: async (owner) => `tok-${owner}`,
      fetchImpl: async (url, init) => {
        urlsSeen.push(url);
        const h = (init?.headers ?? {}) as Record<string, string>;
        authSeen = h['Authorization'] ?? '';
        if (url.endsWith('/pulls/42')) {
          return new Response(JSON.stringify({
            title: 'feat: add check',
            body: 'Closes #12',
            html_url: 'https://github.com/acme/web/pull/42',
            user: { login: 'alice' },
            head: { ref: 'feat/check' },
            base: { ref: 'main' },
            labels: [{ name: 'enhancement' }],
          }), { status: 200 });
        }
        return new Response(JSON.stringify([
          {
            filename: 'src/a.ts',
            additions: 4,
            deletions: 1,
            patch: '+x',
          },
          { filename: '' },
        ]), { status: 200 });
      },
    });

    const cs = await adapter.getChangeset({
      provider: 'github-pr',
      owner: 'acme',
      repo: 'web',
      number: 42,
    });
    assert.equal(authSeen, 'Bearer tok-acme');
    assert.equal(urlsSeen.length, 2);
    assert.equal(cs.title, 'feat: add check');
    assert.equal(cs.author, 'alice');
    assert.deepEqual(cs.labels, ['enhancement']);
    assert.equal(cs.changedFiles?.length, 1);
    assert.equal(cs.changedFiles?.[0]?.path, 'src/a.ts');
  });

  it('rejects non-github-pr refs and surfaces HTTP failures', async () => {
    const adapter = createGitHubChangesetAdapter({
      fetchImpl: async () => new Response('rate limited', { status: 403 }),
    });
    await assert.rejects(
      () => adapter.getChangeset({ provider: 'local-git' }),
      /cannot handle provider "local-git"/,
    );
    await assert.rejects(
      () => adapter.getChangeset({
        provider: 'github-pr',
        owner: 'acme',
        repo: 'web',
        number: 1,
      }),
      /GitHub API HTTP 403/,
    );
  });
});
