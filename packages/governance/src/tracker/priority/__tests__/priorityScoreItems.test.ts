import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcileBoardItems, type ItemState } from '../priorityScoreItems.ts';
import { resolvePriorityScorePolicy } from '../priorityScorePolicy.ts';

describe('reconcileBoardItems', () => {
  const policy = resolvePriorityScorePolicy();

  it('detects source conflicts, missing metadata, dryRun score drift, and invalid effort values', async () => {
    const state: ItemState = {
      drift: [],
      missing: new Map(),
      dryRun: true,
      timeoutMs: 5000,
      valuesUpdated: 0,
      valuesCleared: 0,
    };

    const metrics = new Map([
      ['a/b#1', { roi: 1, effort: 2, conflict: true }],
      ['a/b#2', { roi: 5, conflict: false }],
      ['a/b#3', { roi: 8, effort: 2, conflict: false }],
      ['a/b#4', { roi: 8, effort: 0, conflict: false }],
    ]);

    await reconcileBoardItems(
      async () => new Response('{}', { status: 200 }),
      'https://api.example.test/graphql',
      {
        projectId: 'P1',
        fields: [],
        items: [
          {
            projectId: 'P1',
            itemId: 'I1',
            repo: 'a/b',
            issueNumber: 1,
            state: 'OPEN',
            title: 'Conflict',
            numbers: new Map(),
          },
          {
            projectId: 'P1',
            itemId: 'I2',
            repo: 'a/b',
            issueNumber: 2,
            state: 'OPEN',
            title: 'Missing',
            numbers: new Map(),
          },
          {
            projectId: 'P1',
            itemId: 'I3',
            repo: 'a/b',
            issueNumber: 3,
            state: 'OPEN',
            title: 'Drift',
            numbers: new Map([['Priority Score', 1]]),
          },
          {
            projectId: 'P1',
            itemId: 'I4',
            repo: 'a/b',
            issueNumber: 4,
            state: 'OPEN',
            title: 'Zero',
            numbers: new Map(),
          },
        ],
      },
      'F_SCORE',
      metrics,
      policy,
      state,
    );

    assert.ok(state.drift.some((d) => d.kind === 'source-conflict'));
    assert.ok(state.drift.some((d) => d.kind === 'score-value'));
    assert.ok(state.drift.some((d) => d.kind === 'invalid-source'));
    assert.equal(state.missing.has('a/b#2'), true);
  });
});
