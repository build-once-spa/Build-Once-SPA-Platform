import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBatchedWatchQuery, parseBatchedWatchResponse } from '../githubGraphqlParser.ts';

test('buildBatchedWatchQuery and parseBatchedWatchResponse handle aliased targets', () => {
  const targets = [{ owner: 'org', repo: 'app', prNumber: 7 }];
  const query = buildBatchedWatchQuery(targets);
  assert.ok(query.includes('pullRequest(number: 7)'));
  assert.deepEqual(parseBatchedWatchResponse({ data: {} }, targets), []);
});
