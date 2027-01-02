import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createJiraTaskTrackerAdapter } from '../jiraTaskTrackerAdapter.ts';

describe('createJiraTaskTrackerAdapter', () => {
  it('supports hierarchy, idempotent comments, no-op boardSync, and JQL drift search', async () => {
    const methods: string[] = [];
    const adapter = createJiraTaskTrackerAdapter({
      baseUrl: 'https://jira.example.test',
      bearerToken: 'tok',
      fetchImpl: async (url, init) => {
        methods.push(`${init?.method ?? 'GET'} ${url}`);
        if (url.includes('/issue/PROJ-2?')) {
          return new Response(JSON.stringify({
            key: 'PROJ-2', fields: {
              summary: 'Sub',
              status: { name: 'In Progress' },
              labels: [],
              parent: { key: 'PROJ-1' },
            }
          }), { status: 200 });
        }
        if (url.includes('/issue/PROJ-1?')) {
          return new Response(JSON.stringify({
            key: 'PROJ-1', fields: {
              summary: 'Parent',
              status: { name: 'In Progress' },
              labels: [],
              subtasks: [],
            }
          }), { status: 200 });
        }
        if (url.endsWith('/comment')) return new Response(JSON.stringify({ comments: [{ id: '10', body: '<!-- m --> old' }] }), { status: 200 });
        if (url.endsWith('/comment/10')) return new Response('{}', { status: 200 });
        if (url.endsWith('/search/jql')) return new Response(JSON.stringify({
          issues: [{
            key: 'PROJ-2', fields: {
              summary: 'Sub',
              status: { name: 'In Progress' },
              labels: [],
              subtasks: [],
            }
          }]
        }), { status: 200 });
        return new Response('{}', { status: 200 });
      },
    });

    const ref = { provider: 'jira' as const, key: 'PROJ-2', projectKey: 'PROJ' };
    const h = await adapter.getWorkItemHierarchy(ref);
    assert.equal(h.parent?.ref.provider === 'jira' && h.parent.ref.key, 'PROJ-1');

    await adapter.upsertIdempotentComment(ref, '<!-- m -->', '<!-- m --> updated');
    assert.ok(methods.some((m) => m.startsWith('PUT ') && m.endsWith('/comment/10')));
    assert.equal(await adapter.syncBoardFields(ref, 'delivery:in-progress'), 0);

    const drift = await adapter.listDriftCandidates('PROJ', '2026-12-01T00:00:00Z');
    assert.equal(drift.openItems.length, 1);
  });
});
