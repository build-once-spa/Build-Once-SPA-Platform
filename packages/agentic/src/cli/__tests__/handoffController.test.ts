import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticHandoff } from '../handoffController.ts';

describe('agentic cli handoffController', () => {
  it('validates flags, prepares compliant handoff in dry-run, and blocks disallowed egress', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-'));
    try {
      const loaded = await loadGovernanceConfig(dir);
      const services = { loadGovernanceConfig: async () => loaded };

      const badTo = await handleAgenticHandoff({ command: 'handoff', flags: { to: 'bogus' }, cwd: dir, services });
      assert.equal(badTo.statusCode, 400);

      const okRes = await handleAgenticHandoff({
        command: 'handoff',
        flags: { to: 'codex', 'task-class': 'code-and-unit-test', 'data': 'public-oss', 'dry-run': true },
        cwd: dir,
        services,
      });
      assert.equal(okRes.statusCode, 200);

      const blockedRes = await handleAgenticHandoff({
        command: 'handoff',
        flags: { to: 'freebuff', data: 'private-repo', 'dry-run': true },
        cwd: dir,
        services,
      });
      assert.equal(blockedRes.statusCode, 403);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
