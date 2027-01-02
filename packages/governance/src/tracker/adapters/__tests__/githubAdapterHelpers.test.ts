import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createGitHubJsonRequester,
  isRecord,
  parseRawGitHubIssue,
  parseRawGitHubPull,
  toSubIssueNode,
} from '../githubAdapterHelpers.ts';

describe('githubAdapterHelpers', () => {
  it('normalizes raw GitHub issue and pull payloads and converts to SubIssueNode', () => {
    assert.equal(isRecord({ a: 1 }), true);
    assert.equal(parseRawGitHubIssue(null), null);

    const rawIssue = parseRawGitHubIssue({
      number: 12,
      title: 'Fix',
      state: 'closed',
      html_url: 'https://github.com/a/b/issues/12',
      repository_url: 'https://api.github.com/repos/org/sub',
      labels: [{ name: 'bug' }],
      sub_issues_summary: { total: 3, completed: 2 },
    });
    assert.ok(rawIssue);
    const node = toSubIssueNode(rawIssue, { owner: 'a', repo: 'b', number: 1 });
    assert.equal(node.ref.owner, 'org');
    assert.equal(node.state, 'CLOSED');

    const pull = parseRawGitHubPull({
      number: 9,
      title: 'feat',
      user: { login: 'dev' },
      head: { ref: 'h' },
      merged_at: '2026-01-01T00:00:00Z',
    }, {
      owner: 'a',
      repo: 'b',
      number: 9,
    });
    assert.equal(pull?.author, 'dev');
  });

  it('handles 404 gracefully and throws on 500 in createGitHubJsonRequester', async () => {
    const req = createGitHubJsonRequester('https://api.example.test', 5000, async (url) => {
      if (url.endsWith('/missing')) return new Response('', { status: 404 });
      return new Response('boom', { status: 500 });
    }, { token: 't' });

    const notFound = await req('GET', '/repos/a/b/missing');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.data, null);

    await assert.rejects(() => req('GET', '/repos/a/b/err'), /failed \(500\)/);
  });
});
