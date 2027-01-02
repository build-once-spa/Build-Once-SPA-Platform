import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assertJiraRef,
  createJiraRequester,
  parseJiraComments,
  parseJiraSearchIssues,
  parseJiraTransitions,
  parseRawJiraIssue,
  toJiraNode,
} from '../jiraClient.ts';

describe('jiraClient', () => {
  it('parses Jira issues, comments, transitions, search results, and converts to WorkItemNode', () => {
    assert.throws(() => assertJiraRef({
      provider: 'github',
      owner: 'a',
      repo: 'b',
      number: 1,
    }), /expects provider "jira"/);

    const raw = parseRawJiraIssue({
      key: 'PROJ-42',
      fields: {
        summary: 'Ship',
        status: { name: 'Done', statusCategory: { key: 'done' } },
        labels: ['delivery:live-verified', 9],
        parent: { key: 'PROJ-1' },
      },
    });
    assert.ok(raw);
    const node = toJiraNode(raw, 'https://jira.example.test');
    assert.equal(node.state, 'CLOSED');
    assert.equal(node.deliveryState, 'delivery:live-verified');

    assert.equal(parseJiraComments({ comments: [{ id: '1', body: 'hi' }] })[0]?.body, 'hi');
    assert.equal(parseJiraTransitions({ transitions: [{ id: '31', to: { name: 'Done' } }] })[0]?.id, '31');
    assert.equal(parseJiraSearchIssues({ issues: [{ key: 'PROJ-42', fields: {} }] }).length, 1);
  });

  it('sends authenticated requests via createJiraRequester and throws on non-OK HTTP status', async () => {
    const req = createJiraRequester('https://jira.example.test', 'Bearer t', 5000, async (url) => {
      if (url.endsWith('/ok')) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      return new Response('err', { status: 500 });
    });

    assert.deepEqual(await req('GET', '/ok'), { ok: true });
    await assert.rejects(() => req('POST', '/fail', { x: 1 }), /failed \(500\)/);
  });
});
