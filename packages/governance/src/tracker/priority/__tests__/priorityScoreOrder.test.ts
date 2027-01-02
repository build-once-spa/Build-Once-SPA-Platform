import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectRankAdvisories } from '../priorityScoreOrder.ts';
import { resolvePriorityScorePolicy } from '../priorityScorePolicy.ts';

describe('collectRankAdvisories', () => {
  it('emits rank advisories when open item Rank differs from Priority Score order', () => {
    const policy = resolvePriorityScorePolicy({ reportRankAdvisory: true });
    const metrics = new Map([
      ['a/b#1', { roi: 10, effort: 2, conflict: false }],
      ['a/b#2', { roi: 4, effort: 4, conflict: false }],
    ]);

    const advisories = collectRankAdvisories(
      [{
        projectId: 'P1',
        fields: [],
        items: [
          {
            projectId: 'P1',
            itemId: 'I1',
            repo: 'a/b',
            issueNumber: 1,
            state: 'OPEN',
            title: 'High',
            numbers: new Map([['Rank', 2]]),
          },
          {
            projectId: 'P1',
            itemId: 'I2',
            repo: 'a/b',
            issueNumber: 2,
            state: 'OPEN',
            title: 'Low',
            numbers: new Map([['Rank', 1]]),
          },
        ],
      }],
      metrics,
      policy,
    );

    assert.equal(advisories.length, 2);
    assert.equal(advisories[0]?.issueNumber, 1);
    assert.equal(advisories[0]?.recommendedRank, 1);
  });
});
