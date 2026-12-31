import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runHandoffCheckpoint } from '#agentic/handoff/handoffCheckpoint';
import type { HandoffLedgerProbe } from '#agentic/handoff/types/ledger';
import { evaluateHandoffStopHook, formatHandoffStopHookDecision } from '../handoffStopHook.ts';
import { runAgenticHook } from '../hookRunner.ts';

describe('#650 Handoff Stop & pre-push hook enforcement', () => {
  it('blocks Stop hook when HANDOFF.md is missing/stale and allows when fresh', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-stop-hook-'));
    try {
      const probe: HandoffLedgerProbe = {
        discoverRepos: () => [],
        listWorktrees: () => [],
        latestMutationMs: () => null,
      };

      const blocked = evaluateHandoffStopHook({ rootDir: dir, probe });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.decision, 'block');
      assert.equal(blocked.code, 'HANDOFF_LEDGER_STALE_OR_MISSING');
      assert.deepEqual(formatHandoffStopHookDecision('stdin-json', blocked), {
        decision: 'block',
        code: 'HANDOFF_LEDGER_STALE_OR_MISSING',
        reason: `${blocked.reason} ${blocked.remediation}`,
        remediation: blocked.remediation,
      });

      const stopHookFail = await runAgenticHook({
        kind: 'stop',
        rootDir: dir,
        handoffLedger: { probe },
      });
      assert.equal(stopHookFail.ok, false);
      assert.equal(stopHookFail.exitCode, 1);
      assert.equal(stopHookFail.dimensions[0]?.dimension, 'handoff-ledger');

      const cp = runHandoffCheckpoint({
        rootDir: dir,
        probe,
        pdfRenderer: (mdPath, pdfPath) => {
          fs.writeFileSync(pdfPath, '%PDF-1.4\n%%EOF\n', 'utf8');
          const mtime = fs.statSync(mdPath).mtimeMs + 1000;
          fs.utimesSync(pdfPath, mtime / 1000, mtime / 1000);
          return { ok: true };
        },
      });
      assert.equal(cp.ok, true);

      const allowed = evaluateHandoffStopHook({ rootDir: dir, probe });
      assert.equal(allowed.ok, true);
      assert.equal(allowed.decision, 'allow');
      assert.deepEqual(formatHandoffStopHookDecision('opencode-plugin', allowed), {
        allow: true,
        reason: allowed.reason,
      });

      const stopHookPass = await runAgenticHook({
        kind: 'stop',
        rootDir: dir,
        handoffLedger: { probe },
      });
      assert.equal(stopHookPass.ok, true);
      assert.equal(stopHookPass.exitCode, 0);

      const prePushWithHandoff = await runAgenticHook({
        kind: 'pre-push',
        rootDir: dir,
        handoffLedger: { probe },
      });
      assert.equal(prePushWithHandoff.ok, true);
      assert.equal(prePushWithHandoff.dimensions.some((d) => d.dimension === 'handoff-ledger'), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
