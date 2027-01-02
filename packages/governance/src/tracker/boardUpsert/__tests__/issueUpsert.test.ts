import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { upsertIssuesToProjectBoards } from '../issueUpsert.ts';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

describe('boardUpsert/issueUpsert', () => {
  it('idempotently upserts missing issues with Status=Backlog and skips already-linked cards', async () => {
    const mutations: Array<{ query: string; variables: Record<string, unknown> }> = [];

    const report = await upsertIssuesToProjectBoards({
      projectIds: ['PVT_1'],
      repos: ['openwebclient/openwebclient'],
      states: ['OPEN', 'CLOSED'],
      since: '2026-12-01T00:00:00Z',
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { query: string; variables: Record<string, unknown> };
        if (body.query.includes('node(id:$projectId)')) {
          return jsonRes({
            data: {
              node: {
                id: 'PVT_1',
                field: { id: 'FLD_STATUS', options: [{ id: 'OPT_BACKLOG', name: 'Backlog' }] },
                items: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [{ id: 'ITEM_1', content: { id: 'ISSUE_1' } }],
                },
              },
            },
          });
        }
        if (body.query.includes('repository(owner:$owner,name:$name)')) {
          return jsonRes({
            data: {
              repository: {
                issues: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    { id: 'ISSUE_1', number: 10, state: 'OPEN' },
                    { id: 'ISSUE_2', number: 11, state: 'OPEN' },
                  ],
                },
              },
            },
          });
        }
        if (body.query.includes('addProjectV2ItemById')) {
          mutations.push(body);
          return jsonRes({ data: { addProjectV2ItemById: { item: { id: 'ITEM_2' } } } });
        }
        mutations.push(body);
        return jsonRes({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'ITEM_2' } } } });
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.discoveredRepos, 1);
    assert.equal(report.scannedIssues, 2);
    assert.equal(report.alreadyOnBoard, 1);
    assert.equal(report.upserted, 1);
    assert.equal(report.skipped, 0);
    assert.equal(report.items[0]?.statusSet, 'Backlog');
    assert.equal(mutations.length, 2);
  });

  it('supports dry-run without executing mutations and fails closed on empty projectIds or scope error', async () => {
    const emptyProj = await upsertIssuesToProjectBoards({ projectIds: [] });
    assert.equal(emptyProj.ok, false);
    assert.match(emptyProj.errors[0] ?? '', /ProjectV2 ID is required/);

    let mutated = false;
    const dryReport = await upsertIssuesToProjectBoards({
      projectIds: ['PVT_1'],
      repos: ['build-once-spa/Build-Once-SPA-Platform'],
      dryRun: true,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as { query: string };
        if (body.query.includes('mutation')) mutated = true;
        if (body.query.includes('node(id:$projectId)')) {
          return jsonRes({
            data: {
              node: {
                id: 'PVT_1',
                field: { id: 'F1', options: [{ id: 'O1', name: 'Backlog' }] },
                items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
              }
            },
          });
        }
        return jsonRes({
          data: {
            repository: {
              issues: {
                pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{
                  id: 'I_NEW',
                  number: 425,
                  state: 'OPEN',
                }]
              }
            }
          },
        });
      },
    });

    assert.equal(mutated, false);
    assert.equal(dryReport.ok, true);
    assert.equal(dryReport.dryRun, true);
    assert.equal(dryReport.upserted, 1);

    const scopeFail = await upsertIssuesToProjectBoards({
      projectIds: ['PVT_DENIED'],
      repos: ['openwebclient/openwebclient'],
      maxRetries: 0,
      fetchImpl: async () => jsonRes({ errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible by integration' }] }, 403),
    });
    assert.equal(scopeFail.ok, false);
    assert.ok(scopeFail.errors.some((e) => e.includes('project') && e.includes('read:org')));
  });
});
