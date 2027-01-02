import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGitHubTrackerAdapter } from '../githubAdapter.ts';

describe('createGitHubTrackerAdapter', () => {
  it('fetches PRs, issue hierarchy, upserts marked comments, and lists open issues', async () => {
    const calls: string[] = [];
    const adapter = createGitHubTrackerAdapter({
      apiBaseUrl: 'https://api.example.test',
      token: 'tok',
      fetchImpl: async (url, init) => {
        calls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.endsWith('/pulls/3')) return new Response(JSON.stringify({
          number: 3,
          title: 'PR',
          user: { login: 'u' },
          head: { ref: 'b' },
        }), { status: 200 });
        if (url.endsWith('/issues/5')) return new Response(JSON.stringify({
          number: 5,
          title: 'Child',
          state: 'open',
          sub_issues_summary: { total: 0, completed: 0 },
        }), { status: 200 });
        if (url.endsWith('/issues/5/parent')) return new Response('', { status: 404 });
        if (url.includes('/comments?per_page=100')) return new Response(JSON.stringify([{ id: 88, body: '<!-- m --> old' }]), { status: 200 });
        if (url.endsWith('/issues/comments/88')) return new Response('{}', { status: 200 });
        if (url.includes('/issues?state=open')) return new Response(JSON.stringify([{
          number: 5,
          title: 'Open',
          state: 'open',
          labels: [],
        }]), { status: 200 });
        return new Response('[]', { status: 200 });
      },
    });

    const pr = await adapter.getPullRequest({ owner: 'a', repo: 'b', number: 3 });
    assert.equal(pr.title, 'PR');
    assert.equal(pr.ref.number, 3);

    const h = await adapter.getIssueHierarchy({ owner: 'a', repo: 'b', number: 5 });
    assert.equal(h.parent, null);

    await adapter.upsertMarkedComment({
      owner: 'a',
      repo: 'b',
      number: 5,
    }, '<!-- m -->', '<!-- m --> new');
    assert.ok(calls.some((c) => c.startsWith('PATCH ') && c.endsWith('/issues/comments/88')));

    const open = await adapter.listOpenIssues('a', 'b');
    assert.equal(open.length, 1);
  });
});
