import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { auditAgentTooling, formatAgentToolingReport, parseAgentToolingConfig } from '../inventoryReport.ts';

describe('inventoryReport', () => {
  it('validates config, runs audit, and formats json/markdown/compact reports', () => {
    assert.throws(() => parseAgentToolingConfig({ severity: 'bogus' }), /Invalid agentTooling\.severity/);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-rep-'));
    try {
      const report = auditAgentTooling({
        rootDir: dir,
        config: { severity: 'warn' },
        now: () => new Date('2026-12-28T00:00:00Z'),
      });
      assert.equal(report.ok, true);
      assert.equal(report.exitCode, 0);
      assert.match(formatAgentToolingReport(report, 'markdown', true), /AGENT_TOOLING PASS/);
      assert.equal(JSON.parse(formatAgentToolingReport(report, 'json')).schemaVersion, '1.0');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
