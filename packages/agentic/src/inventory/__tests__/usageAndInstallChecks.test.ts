import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkInstallTargetDrift, consumeObserveLedgerUsage } from '../usageAndInstallChecks.ts';

describe('usageAndInstallChecks', () => {
  it('detects install checksum drift read-only and skips protected harness settings paths', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-inst-'));
    try {
      fs.mkdirSync(path.join(dir, 'src-skills', 's1'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'dst-skills', 's1'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src-skills', 's1', 'SKILL.md'), 'v2');
      fs.writeFileSync(path.join(dir, 'dst-skills', 's1', 'SKILL.md'), 'v1');

      const findings = checkInstallTargetDrift(dir, [
        { harness: 'codex', sourceDir: 'src-skills', targetDir: 'dst-skills' },
        {
          harness: 'agy',
          sourceDir: 'src-skills',
          targetDir: path.join(dir, '.gemini/antigravity/settings.json'),
        },
      ], 'error');

      assert.equal(findings.length, 1);
      assert.equal(findings[0]?.code, 'INSTALL_CHECKSUM_DRIFT');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports unknown usage when observe ledger is absent without fabricating', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-obs-'));
    try {
      const res = consumeObserveLedgerUsage(dir, [], 'missing.jsonl');
      assert.equal(res.usage.status, 'unknown');
      assert.equal(res.usage.sessionCount, 0);
      assert.equal(res.findings.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
