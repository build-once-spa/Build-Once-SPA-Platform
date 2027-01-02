import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { executeJiraDeliveryTransition } from '../jiraOperations.ts';

describe('executeJiraDeliveryTransition', () => {
  it('computes transition plan in dryRun without mutating and updates labels/transitions/comments when live', async () => {
    const calls: string[] = [];
    const jiraReq = async (method: string, apiPath: string) => {
      calls.push(`${method} ${apiPath}`);
      if (method === 'GET' && apiPath.includes('/issue/PROJ-5?')) {
        return {
          key: 'PROJ-5', fields: {
            summary: 'Task',
            status: { name: 'In Progress' },
            labels: ['delivery:in-progress'],
          }
        };
      }
      if (method === 'GET' && apiPath.endsWith('/transitions')) {
        return { transitions: [{ id: '31', to: { name: 'Done', statusCategory: { key: 'done' } } }] };
      }
      return {};
    };

    const ref = { provider: 'jira' as const, key: 'PROJ-5', projectKey: 'PROJ' };
    const dry = await executeJiraDeliveryTransition(jiraReq, ref, 'live-verified', { dryRun: true, commitSha: 'abc' });
    assert.equal(dry.mutated, false);
    assert.equal(calls.length, 1);

    const live = await executeJiraDeliveryTransition(jiraReq, ref, 'live-verified', { dryRun: false, commitSha: 'abc' });
    assert.equal(live.mutated, true);
    assert.ok(calls.some((c) => c.startsWith('PUT /rest/api/3/issue/PROJ-5')));
    assert.ok(calls.some((c) => c.startsWith('POST /rest/api/3/issue/PROJ-5/transitions')));
    assert.ok(calls.some((c) => c.startsWith('POST /rest/api/3/issue/PROJ-5/comment')));
  });
});
