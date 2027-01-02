import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileIssueLabels, reconcileIssueState } from '../deliveryParityMutations.ts';

test('reconcileIssueLabels and reconcileIssueState record dry-run drift without mutating', async () => {
  const drift: Parameters<typeof reconcileIssueLabels>[8] = [];
  const counters = {
    changesDetected: 0,
    labelsAdded: 0,
    labelsRemoved: 0,
    issuesClosed: 0,
    issuesReopened: 0,
    boardItemsUpdated: 0,
  };
  const issue = {
    repo: 'o/r',
    issueNumber: 1,
    title: 'T',
    state: 'CLOSED',
    labels: ['delivery:backlog'],
    items: [],
  };
  const noopFetch: Parameters<typeof reconcileIssueLabels>[4] = async () => ({
    ok: true,
    status: 200,
    text: async () => '{}',
  });

  await reconcileIssueLabels(
    issue,
    'https://api.github.com/repos/o/r',
    ['delivery:backlog'],
    'delivery:in-progress',
    noopFetch,
    1000,
    true,
    undefined,
    drift,
    counters,
  );
  await reconcileIssueState(
    issue,
    'https://api.github.com/repos/o/r',
    'open',
    false,
    ['delivery:in-progress'],
    noopFetch,
    1000,
    true,
    undefined,
    drift,
    counters,
  );
  assert.equal(counters.changesDetected, 3);
  assert.equal(drift.length, 3);
});
