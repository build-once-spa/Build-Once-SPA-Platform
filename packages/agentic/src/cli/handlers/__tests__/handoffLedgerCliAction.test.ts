import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleHandoffCheckAction, handleHandoffCheckpointAction } from '../handoffLedgerCliAction.ts';

describe('#650 handoffLedgerCliAction', () => {
  it('runs checkpoint and check actions directly with deterministic exit codes', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hlca-'));
    try {
      const loaded = await loadGovernanceConfig(dir);
      const services = { loadGovernanceConfig: async () => loaded, now: () => new Date('2026-12-31T02:00:00.000Z') };

      const cp = handleHandoffCheckpointAction({
        command: 'handoff',
        args: ['checkpoint'],
        flags: { 'no-pdf': true, summary: 'Unit test', compact: true },
        cwd: dir,
        services,
      });
      assert.equal(cp.ok, true);
      assert.equal(cp.statusCode, 200);

      const chk = handleHandoffCheckAction({
        command: 'handoff',
        args: ['check'],
        flags: { strict: true, compact: true },
        cwd: dir,
        services,
      });
      assert.equal(chk.ok, false);
      assert.equal(chk.exitCode, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
