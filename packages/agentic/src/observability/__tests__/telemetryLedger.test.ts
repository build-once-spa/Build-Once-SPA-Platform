import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  appendSessionTelemetry,
  readSessionTelemetryLedger,
  renderSessionPrSummary,
  resolveTelemetryLedgerPath,
  summarizeSessionTelemetry,
} from '../telemetryLedger.ts';

describe('agentic observability telemetryLedger', () => {
  it('resolves ledger paths, appends JSONL records, reads, summarizes, and renders PR summary', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-tel-'));
    try {
      const envPath = resolveTelemetryLedgerPath(dir, undefined, { AGENTIC_TELEMETRY_PATH: 'custom/s.jsonl' });
      assert.equal(envPath, path.join(dir, 'custom/s.jsonl'));

      const { record, ledgerPath } = appendSessionTelemetry(
        {
          repo: 'org/repo',
          taskClass: 'code-and-unit-test',
          toolId: 'codex',
          modelId: 'gpt-5',
          costClass: 'C0',
          toolsUsed: ['run_command'],
          filesTouchedCount: 2,
          commandsRunCount: 3,
          gateOutcomes: { test: 'pass' },
          handbackCount: 0,
          estimatedInputTokens: 100,
          estimatedOutputTokens: 50,
        },
        { rootDir: dir },
      );

      const records = readSessionTelemetryLedger(ledgerPath);
      assert.equal(records.length, 1);
      assert.equal(records[0]?.sessionId, record.sessionId);

      const summary = summarizeSessionTelemetry(records);
      assert.equal(summary.byCostClass.C0, 1);
      assert.equal(summary.allGatesPassedCount, 1);
      assert.match(renderSessionPrSummary(records), /Agent Session Telemetry/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
