import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveBoardSyncPolicy } from '../boardSyncPolicy.ts';
import { reconcileSingleIssueParity, type ParityCounters } from '../deliveryParityApply.ts';

describe('reconcileSingleIssueParity', () => {
  it('flags ambiguous labels in dryRun and mutates labels, state, and board columns when live', async () => {
    const policy = resolveBoardSyncPolicy();
    const counters: ParityCounters = {
      changesDetected: 0,
      labelsAdded: 0,
      labelsRemoved: 0,
      issuesClosed: 0,
      issuesReopened: 0,
      boardItemsUpdated: 0,
    };
    const drift = [] as Parameters<typeof reconcileSingleIssueParity>[8];

    await reconcileSingleIssueParity(
      {
        repo: 'a/b',
        issueNumber: 1,
        title: 'Bad',
        state: 'OPEN',
        labels: ['delivery:in-progress', 'delivery:remediating'],
        items: [],
      },
      policy,
      async () => new Response('{}', { status: 200 }),
      'https://api.example.test/graphql',
      'https://api.example.test',
      5000,
      true,
      'tok',
      drift,
      counters,
    );
    assert.equal(drift[0]?.kind, 'multiple-labels');

    const liveDrift = [] as Parameters<typeof reconcileSingleIssueParity>[8];
    await reconcileSingleIssueParity(
      {
        repo: 'a/b',
        issueNumber: 2,
        title: 'Closed Legacy',
        state: 'CLOSED',
        labels: [],
        items: [{
          projectId: 'P1',
          itemId: 'I1',
          fieldId: 'F1',
          currentOptionId: 'OPT_WIP',
          options: new Map([['Live Verified', 'OPT_DONE']]),
        }],
      },
      policy,
      async (url) => {
        if (url.endsWith('/labels')) return new Response('{}', { status: 201 });
        if (url.endsWith('/graphql')) return new Response(JSON.stringify({ data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'I1' } } } }), { status: 200 });
        return new Response('{}', { status: 200 });
      },
      'https://api.example.test/graphql',
      'https://api.example.test',
      5000,
      false,
      'tok',
      liveDrift,
      counters,
    );
    assert.equal(counters.labelsAdded, 1);
    assert.equal(counters.boardItemsUpdated, 1);
  });
});
