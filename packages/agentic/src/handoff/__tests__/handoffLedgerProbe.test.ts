import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createDefaultHandoffLedgerProbe } from '../handoffLedgerProbe.ts';

describe('#650 handoffLedgerProbe', () => {
  it('discovers immediate git repository children and returns null for non-git paths', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-probe-'));
    try {
      const repoA = path.join(dir, 'repo-a');
      const nonRepo = path.join(dir, 'notes');
      fs.mkdirSync(path.join(repoA, '.git'), { recursive: true });
      fs.mkdirSync(nonRepo, { recursive: true });

      const probe = createDefaultHandoffLedgerProbe();
      assert.deepEqual(probe.discoverRepos(dir), [repoA]);
      assert.equal(probe.latestMutationMs(nonRepo), null);
      assert.deepEqual(probe.listWorktrees(nonRepo), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
