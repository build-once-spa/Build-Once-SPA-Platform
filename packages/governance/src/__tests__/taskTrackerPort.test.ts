import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import {
  adfToText, applyWorkItemDeliveryTransitions, createGitHubTaskTrackerAdapter,
  createJiraTaskTrackerAdapter, dispatchGovernanceCli, extractDeliveryWorkItemRefs,
  formatWorkItemRef, parseWorkItemRef, syncParentWorkItem, textToAdf,
} from '../index.ts';

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

describe('Provider-agnostic TaskTracker port (#80)', () => {
  it('should parse, format, and extract GitHub repo-scoped and Jira keyed WorkItemRefs', () => {
    const jira = parseWorkItemRef('PROJ-123');
    assert.deepEqual(jira, { provider: 'jira', key: 'PROJ-123', projectKey: 'PROJ' });
    assert.equal(formatWorkItemRef(jira), 'PROJ-123');
    assert.deepEqual(parseWorkItemRef('acme/web#42'), {
      provider: 'github',
      owner: 'acme',
      repo: 'web',
      number: 42,
    });
    assert.deepEqual(parseWorkItemRef('#7', { owner: 'acme', repo: 'web' }), {
      provider: 'github',
      owner: 'acme',
      repo: 'web',
      number: 7,
    });
    assert.equal(parseWorkItemRef('not-a-ref'), null);

    const extracted = extractDeliveryWorkItemRefs('Closes PROJ-123, Fixes #7, Resolves acme/web#7', { owner: 'acme', repo: 'web' });
    assert.deepEqual(extracted.map(formatWorkItemRef), ['PROJ-123', 'acme/web#7']);
  });

  it('should execute all 5 TaskTrackerAdapter ops against a Jira Cloud REST v3 dual-mode wire server', async () => {
    const comments: Array<{ id: string; body: unknown }> = [];
    let labels = ['delivery:in-progress'];
    let statusName = 'In Progress';
    let authSeen = '';

    const server = http.createServer(async (req, res) => {
      authSeen = String(req.headers.authorization ?? '');
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const raw = await readBody(req);
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const send = (code: number, payload?: unknown) => {
        if (payload === undefined) {
          res.writeHead(code).end();
          return;
        }
        res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));
      };

      if (req.method === 'GET' && url.pathname === '/rest/api/3/issue/PROJ-101') {
        send(200, {
          key: 'PROJ-101', fields: {
            summary: 'Child task',
            status: { name: statusName, statusCategory: { key: statusName === 'Done' ? 'done' : 'indeterminate' } },
            labels,
            parent: { key: 'PROJ-100' },
          }
        });
      } else if (req.method === 'GET' && url.pathname === '/rest/api/3/issue/PROJ-100') {
        send(200, {
          key: 'PROJ-100', fields: {
            summary: 'Parent Epic',
            status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
            labels: [],
            subtasks: [{
              key: 'PROJ-101', fields: {
                summary: 'Child task',
                status: { name: 'Done', statusCategory: { key: 'done' } },
                labels: [],
              }
            }],
          }
        });
      } else if (req.method === 'PUT' && url.pathname.includes('/comment/')) {
        const found = comments.find((c) => c.id === url.pathname.split('/').pop());
        if (found) found.body = body['body'];
        send(200, found ?? {});
      } else if (req.method === 'PUT' && url.pathname.startsWith('/rest/api/3/issue/')) {
        const fields = body['fields'] as { labels?: string[] } | undefined;
        if (fields?.labels) labels = fields.labels;
        send(204);
      } else if (req.method === 'GET' && url.pathname.endsWith('/transitions')) {
        send(200, { transitions: [{ id: '31', to: { name: 'Done', statusCategory: { key: 'done' } } }] });
      } else if (req.method === 'POST' && url.pathname.endsWith('/transitions')) {
        statusName = 'Done';
        send(204);
      } else if (req.method === 'GET' && url.pathname.endsWith('/comment')) {
        send(200, { comments });
      } else if (req.method === 'POST' && url.pathname.endsWith('/comment')) {
        comments.push({ id: String(comments.length + 1), body: body['body'] });
        send(201, { id: String(comments.length) });
      } else if (req.method === 'POST' && url.pathname === '/rest/api/3/search/jql') {
        send(200, {
          issues: [{
            key: 'PROJ-100', fields: {
              summary: 'Parent Epic',
              status: { name: 'In Progress' },
              labels: [],
              subtasks: [{ key: 'PROJ-101', fields: { status: { name: 'Done' } } }],
            }
          }]
        });
      } else send(404);
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = process.env['JIRA_LIVE_URL'] ?? `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const adapter = createJiraTaskTrackerAdapter({
        baseUrl,
        email: 'bot@acme.test',
        apiToken: 'tok-123',
      });
      const ref = { provider: 'jira' as const, key: 'PROJ-101', projectKey: 'PROJ' };
      const hierarchy = await adapter.getWorkItemHierarchy(ref);
      assert.equal(hierarchy.parent?.ref.provider === 'jira' && hierarchy.parent.ref.key, 'PROJ-100');
      assert.equal(authSeen.startsWith('Basic '), true);

      const batch = await applyWorkItemDeliveryTransitions(adapter, [ref], 'live-verified', { commitSha: 'abc1234' });
      assert.equal(batch.results[0]?.plan.nextState, 'delivery:live-verified');
      assert.equal(statusName, 'Done');
      assert.deepEqual(labels, ['delivery:live-verified']);

      await adapter.upsertIdempotentComment(ref, '<!-- marker -->', '<!-- marker -->\nFirst');
      await adapter.upsertIdempotentComment(ref, '<!-- marker -->', '<!-- marker -->\nUpdated');
      const markerComments = comments.filter((c) => adfToText(c.body).includes('<!-- marker -->'));
      assert.equal(markerComments.length, 1);
      assert.match(adfToText(markerComments[0]?.body), /Updated/);
      assert.equal(await adapter.syncBoardFields(ref, 'delivery:live-verified'), 0);

      const drift = await adapter.listDriftCandidates('PROJ', '2026-12-01T00:00:00Z');
      assert.equal(drift.openItems[0]?.closedChildCount, 1);
      assert.equal((await syncParentWorkItem(adapter, ref)).closedParent, true);

      assert.equal((await dispatchGovernanceCli([
        'ticket-delivery',
        '--event',
        'live-verified',
        '--work-items',
        'PROJ-101',
        '--jira-url',
        baseUrl,
        '--dry-run',
      ])).ok, true);
      assert.equal((await dispatchGovernanceCli([
        'sync-parent-issue',
        '--work-item',
        'PROJ-101',
        '--jira-url',
        baseUrl,
        '--dry-run',
      ])).ok, true);
      assert.equal(adfToText(textToAdf('hello')), 'hello');
    } finally { server.close(); }
  });

  it('should execute all 5 TaskTrackerAdapter ops against a GitHub REST + GraphQL wire server', async () => {
    let graphqlCalls = 0;
    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/graphql') {
        graphqlCalls += 1;
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data: { repository: { issue: { projectItems: { nodes: [] } } } } }));
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/42') {
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({
          number: 42,
          title: 'Ship port',
          state: 'open',
          html_url: 'https://github.com/acme/web/issues/42',
          labels: [],
        }));
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/42/parent') {
        res.writeHead(404).end();
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues') {
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify([{
          number: 42,
          title: 'Ship port',
          state: 'open',
          html_url: 'https://github.com/acme/web/issues/42',
          labels: [],
        }]));
      } else {
        res.writeHead(201, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true }));
      }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const apiBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const adapter = createGitHubTaskTrackerAdapter({
        apiBaseUrl,
        graphqlUrl: `${apiBaseUrl}/graphql`,
        token: 'gh-tok',
      });
      const ref = {
        provider: 'github' as const,
        owner: 'acme',
        repo: 'web',
        number: 42,
      };
      assert.equal((await adapter.getWorkItemHierarchy(ref)).item.title, 'Ship port');
      assert.equal((await applyWorkItemDeliveryTransitions(adapter, [ref], 'pr-opened')).results[0]?.plan.nextState, 'delivery:pr-checks-running');
      assert.equal(graphqlCalls, 1);
      assert.equal((await adapter.listDriftCandidates('acme/web', '2026-12-01T00:00:00Z')).openItems.length, 1);
    } finally { server.close(); }
  });
});
