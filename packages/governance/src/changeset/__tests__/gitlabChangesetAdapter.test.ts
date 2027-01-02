import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGitLabChangesetAdapter } from '../gitlabChangesetAdapter.ts';

describe('createGitLabChangesetAdapter', () => {
  it('parses GitLab MR changes with PRIVATE-TOKEN header and diff line counts', async () => {
    let seenToken = '';
    const adapter = createGitLabChangesetAdapter({
      token: 'glpat-123',
      tokenHeader: 'PRIVATE-TOKEN',
      apiBaseUrl: 'https://gitlab.example.test/api/v4/',
      fetchImpl: async (url, init) => {
        const h = (init?.headers ?? {}) as Record<string, string>;
        seenToken = h['PRIVATE-TOKEN'] ?? '';
        assert.match(url, /projects\/group%2Fapp\/merge_requests\/7\/changes$/);
        return new Response(JSON.stringify({
          title: 'chore: update',
          description: null,
          web_url: 'https://gitlab.example.test/group/app/-/merge_requests/7',
          source_branch: 'feat',
          target_branch: 'main',
          labels: ['ci', 42],
          author: { username: 'dana' },
          changes: [
            { new_path: 'src/a.ts', diff: '--- a\n+++ b\n+one\n+two\n-old\n' },
            { old_path: '', new_path: '' },
          ],
        }), { status: 200 });
      },
    });

    const cs = await adapter.getChangeset({
      provider: 'gitlab-mr',
      projectPath: 'group/app',
      iid: 7,
    });
    assert.equal(seenToken, 'glpat-123');
    assert.equal(cs.author, 'dana');
    assert.deepEqual(cs.labels, ['ci']);
    assert.equal(cs.changedFiles?.length, 1);
    assert.equal(cs.changedFiles?.[0]?.additions, 2);
    assert.equal(cs.changedFiles?.[0]?.deletions, 1);
  });

  it('rejects non-gitlab-mr refs and non-OK responses', async () => {
    const adapter = createGitLabChangesetAdapter({
      fetchImpl: async () => new Response('unauthorized', { status: 401 }),
    });
    await assert.rejects(
      () => adapter.getChangeset({
        provider: 'github-pr',
        owner: 'a',
        repo: 'b',
        number: 1,
      }),
      /cannot handle provider "github-pr"/,
    );
    await assert.rejects(
      () => adapter.getChangeset({ provider: 'gitlab-mr', projectPath: 'g/p', iid: 1 }),
      /GitLab API HTTP 401/,
    );
  });
});
