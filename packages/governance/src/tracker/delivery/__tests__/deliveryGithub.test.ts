import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyDeliveryTransitionToGithub } from '../deliveryGithub.ts';

describe('applyDeliveryTransitionToGithub', () => {
  it('computes dryRun transitions and applies live mutations without cascading when disabled', async () => {
    const methods: string[] = [];
    const dry = await applyDeliveryTransitionToGithub({
      owner: 'acme', repo: 'web', event: 'pr-merged', sourceText: 'Closes #15', dryRun: true, token: 't',
      apiBaseUrl: 'https://api.example.test',
      fetchImpl: async (_url, init) => {
        methods.push(init?.method ?? 'GET');
        return new Response(JSON.stringify({ state: 'open', labels: [{ name: 'delivery:in-progress' }] }), { status: 200 });
      },
    });
    assert.equal(dry.results[0]?.mutated, false);
    assert.deepEqual(methods, ['GET']);

    const live = await applyDeliveryTransitionToGithub({
      owner: 'acme', repo: 'web', event: 'live-verified', issues: [15], dryRun: false,
      syncProjects: false, cascadeParentRollup: false, token: 't',
      apiBaseUrl: 'https://api.example.test',
      fetchImpl: async (url, init) => {
        methods.push(`${init?.method ?? 'GET'} ${url}`);
        if ((init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify({ state: 'open', labels: [{ name: 'delivery:merged-pending-prod' }] }), { status: 200 });
        }
        return new Response('{}', { status: 201 });
      },
    });
    assert.equal(live.results[0]?.mutated, true);
    assert.equal(live.results[0]?.plan.closeIssue, true);
  });
});
