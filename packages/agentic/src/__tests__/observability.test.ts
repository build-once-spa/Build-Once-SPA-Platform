import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  TelemetryValidationError,
  appendSessionTelemetry,
  buildSessionTelemetryRecord,
  dispatchAgenticCli,
  readSessionTelemetryLedger,
  renderSessionPrSummary,
  resolveTelemetryLedgerPath,
  summarizeSessionTelemetry,
} from '../index.ts';

const NOW = new Date('2026-12-22T06:00:00Z');

describe('Structured session observability (#64, RFC-007 Chapter 02 §4)', () => {
  it('should resolve ledger precedence, append/read JSONL, aggregate summary, and render 3-line PR summary', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-obs-'));
    try {
      const envLedger = path.join(dir, 'custom', 'env-sessions.jsonl');
      assert.equal(resolveTelemetryLedgerPath(dir, undefined, { AGENTIC_TELEMETRY_PATH: envLedger }), envLedger);
      assert.equal(
        resolveTelemetryLedgerPath(dir, 'explicit.jsonl', { AGENTIC_TELEMETRY_PATH: envLedger }),
        path.join(dir, 'explicit.jsonl'),
      );

      const first = appendSessionTelemetry(
        {
          sessionId: 'sess-1',
          repo: 'build-once-spa/Build-Once-SPA-Platform',
          taskClass: 'code-and-unit-test',
          toolId: 'freebuff-cli',
          modelId: 'open-coder',
          costClass: 'C1_HOSTED_FREE',
          toolsUsed: ['read_file', 'edit_file', 'read_file'],
          filesTouchedCount: 3,
          commandsRunCount: 4,
          gateOutcomes: { lint: 'pass', test: 'pass', coverage: 'pass' },
          handbackCount: 0,
          tokenEvidence: 'measured',
          estimatedInputTokens: 1200,
          estimatedOutputTokens: 400,
          durationMs: 14500,
        },
        { rootDir: dir, now: () => NOW },
      );
      assert.equal(first.record.costClass, 'C1');
      assert.equal(first.record.estimatedUsd, 0);
      assert.deepEqual(first.record.toolsUsed, ['read_file', 'edit_file']);

      appendSessionTelemetry(
        {
          sessionId: 'sess-2',
          repo: 'build-once-spa/Build-Once-SPA-Platform',
          taskClass: 'docs-only',
          toolId: 'antigravity-cli',
          modelId: 'gemini-pro',
          costClass: 'C2',
          toolsUsed: ['read_file'],
          filesTouchedCount: 1,
          commandsRunCount: 2,
          gateOutcomes: { lint: 'pass', test: 'skip' },
          handbackCount: 1,
          estimatedInputTokens: 800,
          estimatedOutputTokens: 200,
          estimatedUsd: 0.0125,
          durationMs: 5500,
        },
        { rootDir: dir, now: () => NOW },
      );

      const records = readSessionTelemetryLedger(first.ledgerPath);
      assert.equal(records.length, 2);

      const summary = summarizeSessionTelemetry(records);
      assert.equal(summary.sessionCount, 2);
      assert.equal(summary.byCostClass.C1, 1);
      assert.equal(summary.byCostClass.C2, 1);
      assert.equal(summary.totalFilesTouched, 4);
      assert.equal(summary.totalHandbacks, 1);
      assert.equal(summary.measuredTokensTotal, 1600);
      assert.equal(summary.estimatedTokensTotal, 1000);
      assert.equal(summary.allGatesPassedCount, 1);

      const prSummary = renderSessionPrSummary(records);
      assert.equal(prSummary.split('\n').length, 3);
      assert.match(prSummary, /2 sessions/);
      assert.match(prSummary, /\$0\.0125/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should reject secrets, email PII, and multi-line/oversized raw prompts per RFC-007 §4.2', () => {
    const base = {
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      taskClass: 'read-only-audit' as const,
      toolId: 'antigravity-cli',
      modelId: 'gemini-pro',
      costClass: 'C2' as const,
      filesTouchedCount: 0,
      commandsRunCount: 1,
      gateOutcomes: { lint: 'pass' as const },
      handbackCount: 0,
    };

    assert.throws(
      () => buildSessionTelemetryRecord({ ...base, modelId: `${'ghp'}_1234567890abcdef123456` }),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'SECRET_OR_PII_DETECTED',
    );
    assert.throws(
      () => buildSessionTelemetryRecord({ ...base, toolId: `${'sk'}-proj1234567890abcdef` }),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'SECRET_OR_PII_DETECTED',
    );
    assert.throws(
      () => buildSessionTelemetryRecord({ ...base, repo: 'user@example.com' }),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'SECRET_OR_PII_DETECTED',
    );
    assert.throws(
      () => buildSessionTelemetryRecord({ ...base, modelId: 'line1\nline2' }),
      (err: unknown) => err instanceof TelemetryValidationError && err.code === 'RAW_PROMPT_OR_SNIPPET_DETECTED',
    );
  });

  it('should support observe record, summary, and pr-summary CLI commands with deterministic exit codes', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-obs-cli-'));
    const ledger = path.join(dir, 'sessions.jsonl');
    try {
      const emptyPr = await dispatchAgenticCli([
        'observe',
        'pr-summary',
        '--ledger',
        ledger,
      ], { cwd: dir });
      assert.equal(emptyPr.ok, false);
      assert.equal(emptyPr.exitCode, 1);

      const rec = await dispatchAgenticCli(
        [
          'observe', 'record',
          '--repo', 'build-once-spa/Build-Once-SPA-Platform',
          '--task-class', 'code-and-unit-test',
          '--tool', 'antigravity-cli',
          '--model', 'gemini-pro',
          '--cost-class', 'C2',
          '--files', '4',
          '--commands', '3',
          '--handbacks', '1',
          '--gates', 'lint=pass,test=pass',
          '--tools', 'read_file,edit_file',
          '--input-tokens', '2000',
          '--output-tokens', '500',
          '--token-evidence', 'measured',
          '--usd', '0.02',
          '--duration-ms', '9200',
          '--ledger', ledger,
        ],
        { cwd: dir, serviceOverrides: { now: () => NOW } },
      );
      assert.equal(rec.ok, true);

      const sum = await dispatchAgenticCli([
        'observe',
        'summary',
        '--ledger',
        ledger,
      ], { cwd: dir });
      assert.equal(sum.ok, true);
      assert.match(sum.rawText ?? '', /Sessions: 1/);

      const pr = await dispatchAgenticCli([
        'observe',
        'pr-summary',
        '--ledger',
        ledger,
      ], { cwd: dir });
      assert.equal(pr.ok, true);
      assert.match(pr.rawText ?? '', /Agent Session Telemetry/);
      assert.match(pr.rawText ?? '', /2500 tok \(measured\)/);

      const secretFail = await dispatchAgenticCli(
        [
          'observe', 'record',
          '--repo', 'owner/repo',
          '--task-class', 'docs-only',
          '--tool', 'cli',
          '--model', `${'ghp'}_1234567890abcdef123456`,
          '--cost-class', 'C1',
          '--ledger', ledger,
        ],
        { cwd: dir },
      );
      assert.equal(secretFail.ok, false);
      assert.equal(secretFail.statusCode, 422);
      assert.equal(secretFail.exitCode, 1);

      const badSub = await dispatchAgenticCli(['observe', 'bogus'], { cwd: dir });
      assert.equal(badSub.ok, false);
      assert.equal(badSub.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
