import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { summarizeGraphMetrics } from '../topoTarjan.ts';

describe('topoTarjan', () => {
  it('detects deterministic Tarjan SCC cycles, condensation depth, and reachability', () => {
    const nodes = ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'isolated.ts'];
    const adj = new Map<string, readonly string[]>([
      ['a.ts', ['b.ts']],
      ['b.ts', ['a.ts', 'c.ts']],
      ['c.ts', ['d.ts']],
      ['d.ts', []],
      ['isolated.ts', []],
    ]);

    const summary = summarizeGraphMetrics(nodes, adj);
    assert.equal(summary.nodeCount, 5);
    assert.equal(summary.edgeCount, 4);
    assert.equal(summary.sccCount, 1);
    assert.deepEqual(summary.cycles, [['a.ts', 'b.ts']]);
    assert.equal(summary.maxDepth, 2);
    assert.equal(summary.isolatedCount, 1);
    assert.ok(summary.avgReach > 0);
  });

  it('handles acyclic graphs and self-loops accurately', () => {
    const nodes = ['x.ts', 'y.ts'];
    const adj = new Map<string, readonly string[]>([
      ['x.ts', ['x.ts', 'y.ts']],
      ['y.ts', []],
    ]);
    const summary = summarizeGraphMetrics(nodes, adj);
    assert.equal(summary.sccCount, 1);
    assert.deepEqual(summary.cycles, [['x.ts']]);
    assert.equal(summary.maxDepth, 1);
  });
});
