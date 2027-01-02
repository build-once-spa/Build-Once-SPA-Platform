import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveBoardSyncPolicy } from '#tracker/board/boardSyncPolicy.ts';
import { applySingleIssueGithubMutations } from '../deliveryGithubMutations.ts';

describe('applySingleIssueGithubMutations', () => {
  it('ensures labels, removes stale labels, updates issue state, and posts ledger/status comments', async () => {
    const calls: string[] = [];
    const ensured = new Set<string>();

    await applySingleIssueGithubMutations({
      fetchImpl: async (url, init) => {
        calls.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.endsWith('/labels')) return new Response('{}', { status: 201 });
        return new Response('{}', { status: 200 });
      },
      repoBase: 'https://api.example.test/repos/a/b',
      apiBase: 'https://api.example.test',
      token: 'tok',
      timeoutMs: 5000,
      issueNumber: 8,
      labelNames: ['delivery:in-progress'],
      plan: {
        previousState: 'delivery:in-progress',
        nextState: 'delivery:live-verified',
        labelToAdd: 'delivery:live-verified',
        labelsToRemove: ['delivery:in-progress'],
        reopenIssue: false,
        closeIssue: true,
        commentBody: 'done',
      },
      ensuredLabels: ensured,
      ledgerUpdate: undefined,
      options: {
        owner: 'a',
        repo: 'b',
        event: 'live-verified',
        syncProjects: false,
      },
      boardPolicy: resolveBoardSyncPolicy(),
      boardTokens: [],
    });

    assert.equal(ensured.has('delivery:live-verified'), true);
    assert.ok(calls.some((c) => c.startsWith('DELETE ') && c.includes('delivery%3Ain-progress')));
    assert.ok(calls.some((c) => c.startsWith('PATCH ') && c.endsWith('/issues/8')));
    assert.ok(calls.some((c) => c.startsWith('POST ') && c.endsWith('/issues/8/comments')));
  });
});
