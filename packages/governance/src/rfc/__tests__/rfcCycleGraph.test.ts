import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { detectWorkspacePackageCycles, findCyclesInGraph } from '../rfcCycleGraph.ts';

describe('rfcCycleGraph', () => {
  it('finds unique elementary cycles in adjacency graphs', () => {
    const adj = new Map<string, readonly string[]>([
      ['a', ['b']],
      ['b', ['c']],
      ['c', ['a']],
      ['d', []],
    ]);
    const cycles = findCyclesInGraph(adj);
    assert.equal(cycles.length, 1);
    assert.deepEqual(cycles[0], ['a', 'b', 'c', 'a']);
  });

  it('detects circular workspace package dependencies', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pkg-cycle-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages/one'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages/two'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/one/package.json'), JSON.stringify({ name: '@s/one', dependencies: { '@s/two': '1.0.0' } }));
      fs.writeFileSync(path.join(dir, 'packages/two/package.json'), JSON.stringify({ name: '@s/two', peerDependencies: { '@s/one': '1.0.0' } }));

      const cycles = detectWorkspacePackageCycles(dir);
      assert.equal(cycles.length, 1);
      assert.equal(cycles[0]?.scope, 'workspace-package');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
