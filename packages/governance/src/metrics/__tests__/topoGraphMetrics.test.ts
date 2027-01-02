import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCondensationDepth, countReachable } from '../topoGraphMetrics.ts';

test('computeCondensationDepth and countReachable measure DAG depth and reachability', () => {
  const adj = new Map<string, readonly string[]>([
    ['a', ['b']],
    ['b', ['c']],
    ['c', []],
  ]);
  assert.equal(computeCondensationDepth([['a'], ['b'], ['c']], adj), 2);
  assert.equal(countReachable('a', adj), 2);
});
