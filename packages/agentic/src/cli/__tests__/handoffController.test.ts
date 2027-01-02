import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { dispatchAgenticCli } from '../router.ts';
import { handleAgenticHandoff } from '../handoffController.ts';

describe('agentic cli handoffController', () => {
  it('validates flags, prepares compliant handoff in dry-run, and blocks disallowed egress', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-'));
    try {
      const loaded = await loadGovernanceConfig(dir);
      const services = { loadGovernanceConfig: async () => loaded };

      const badTo = await handleAgenticHandoff({
        command: 'handoff',
        flags: { to: 'bogus' },
        cwd: dir,
        services,
      });
      assert.equal(badTo.statusCode, 400);

      const okRes = await handleAgenticHandoff({
        command: 'handoff',
        flags: {
          to: 'codex',
          'task-class': 'code-and-unit-test',
          'data': 'public-oss',
          'dry-run': true,
        },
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

  it('supports handoff checkpoint, handoff check, and hooks --kind stop via CLI router', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-cli-'));
    try {
      const badLag = await dispatchAgenticCli([
        'handoff',
        'check',
        '--max-lag-minutes',
        '-5',
      ], { cwd: dir });
      assert.equal(badLag.statusCode, 400);
      assert.equal(badLag.exitCode, 2);

      const missingCheck = await dispatchAgenticCli([
        'handoff',
        'check',
        '--strict',
        '--compact',
      ], { cwd: dir });
      assert.equal(missingCheck.statusCode, 422);
      assert.equal(missingCheck.exitCode, 1);
      assert.match(missingCheck.rawText ?? '', /^HANDOFF CHECK FAIL/);

      const checkpointRes = await dispatchAgenticCli(
        [
          'handoff',
          'checkpoint',
          '--no-pdf',
          '--summary',
          'CLI checkpoint',
          '--prs',
          'Platform#650',
          '--compact',
        ],
        { cwd: dir },
      );
      assert.equal(checkpointRes.statusCode, 200);
      assert.match(checkpointRes.rawText ?? '', /^HANDOFF CHECKPOINT OK/);

      const pdfPath = path.join(dir, 'HANDOFF.pdf');
      const mdPath = path.join(dir, 'HANDOFF.md');
      fs.writeFileSync(pdfPath, '%PDF-1.4\n%%EOF\n', 'utf8');
      const mtime = fs.statSync(mdPath).mtimeMs + 1000;
      fs.utimesSync(pdfPath, mtime / 1000, mtime / 1000);

      const passCheck = await dispatchAgenticCli([
        'handoff',
        'check',
        '--strict',
        '--compact',
      ], { cwd: dir });
      assert.equal(passCheck.statusCode, 200);
      assert.equal(passCheck.exitCode, 0);
      assert.match(passCheck.rawText ?? '', /^HANDOFF CHECK PASS/);

      const stopHookPass = await dispatchAgenticCli([
        'hooks',
        'run',
        '--kind',
        'stop',
        '--strict',
        '--compact',
      ], { cwd: dir });
      assert.equal(stopHookPass.statusCode, 200);
      assert.equal(stopHookPass.exitCode, 0);
      assert.match(stopHookPass.rawText ?? '', /^HOOKS stop PASS/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
