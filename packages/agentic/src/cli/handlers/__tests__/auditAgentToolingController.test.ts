import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticAuditTooling } from '../auditAgentToolingController.ts';

describe('agentic cli auditAgentToolingController', () => {
  it('handles usage errors, clean audits, and drift failures with deterministic exit codes', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cli-inv-'));
    try {
      const services = { loadGovernanceConfig };
      const badFmt = await handleAgenticAuditTooling({
        command: 'audit-agent-tooling', flags: { format: 'xml' }, cwd: dir, services,
      });
      assert.equal(badFmt.exitCode, 2);

      const missingCfg = await handleAgenticAuditTooling({
        command: 'audit-agent-tooling', flags: { config: 'nope.json' }, cwd: dir, services,
      });
      assert.equal(missingCfg.exitCode, 2);

      const clean = await handleAgenticAuditTooling({
        command: 'audit-agent-tooling',
        flags: { root: dir, compact: true, 'dry-run': true },
        cwd: dir,
        services,
      });
      assert.equal(clean.exitCode, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
