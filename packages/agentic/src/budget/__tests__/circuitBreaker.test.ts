import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleAgenticBudget } from '#agentic/cli/handlers/budgetController';
import { createAgenticServices, parseAgenticFlags } from '#agentic/cli/router';
import type { AgenticCliEvent } from '#agentic/cli/types';
import {
  loadBudgetState,
  raiseBudgetWindow,
  resetBudgetState,
  saveBudgetState,
} from '../budgetState.ts';
import { DEFAULT_EFFICIENCY_BUDGET, evaluateCircuitBreaker } from '../circuitBreaker.ts';
import { estimateTranscriptUsage } from '../estimator.ts';
import type { BudgetState } from '../types.ts';

function makeBudgetEvent(argv: readonly string[], cwd: string): AgenticCliEvent {
  const args: string[] = [];
  for (const token of argv) {
    if (token.startsWith('--')) break;
    args.push(token);
  }
  return {
    command: 'budget',
    args,
    flags: parseAgenticFlags(argv.slice(args.length)),
    cwd,
    services: createAgenticServices({ now: () => new Date('2026-12-27T20:00:00Z') }),
  };
}

/** Simulates an unguarded agent tool loop without circuit-breaker checks. */
function runUnguardedLoop(iterations: number, hook?: (step: number) => { exitCode: number }): { completed: number; haltedAt?: number } {
  let completed = 0;
  for (let step = 1; step <= iterations; step += 1) {
    if (hook && hook(step).exitCode === 2) {
      return { completed, haltedAt: step };
    }
    completed += 1;
  }
  return { completed };
}

describe('#422 Efficiency Circuit-Breaker, Estimators & Budget State', () => {
  it('exposes exact DEFAULT_EFFICIENCY_BUDGET defaults', () => {
    assert.equal(DEFAULT_EFFICIENCY_BUDGET.schemaVersion, '1.0');
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.tokens, { softWarn: 120_000, hardStop: 200_000 });
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.usd, { softWarn: 2.0, hardStop: 5.0 });
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.toolCalls, { softWarn: 30, hardStop: 50 });
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.consecutiveRetries, { softWarn: 2, hardStop: 3 });
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.subagentSpawns, { softWarn: 8, hardStop: 12 });
    assert.deepEqual(DEFAULT_EFFICIENCY_BUDGET.allowlistedReadOnlyTools, [
      'read_file',
      'enter_plan_mode',
      'manage_task',
      'update_steps',
      'ask_question',
    ]);
  });

  it('computes exact telemetry tokens/USD and deterministic Math.ceil(bytes/4) fallback', () => {
    const exact = estimateTranscriptUsage({
      inputTokens: 1500,
      outputTokens: 500,
      usd: 0.042,
      modelTier: 'frontier',
    });
    assert.equal(exact.tokens, 2000);
    assert.equal(exact.usd, 0.042);
    assert.equal(exact.tokenSource, 'telemetry');
    assert.equal(exact.usdSource, 'telemetry');

    const fallback = estimateTranscriptUsage({
      transcriptBytes: 800_001,
      modelTier: 'frontier',
    });
    assert.equal(fallback.tokens, 200_001);
    assert.equal(fallback.tokenSource, 'transcript-bytes');
    assert.equal(fallback.usdSource, 'rate-estimated');
    assert.equal(fallback.perMillionTokens, 15.0);
    assert.equal(fallback.usd, 3.000015);

    const customRate = estimateTranscriptUsage({
      transcriptBytes: 4000,
      perMillionTokens: 2.5,
    });
    assert.equal(customRate.tokens, 1000);
    assert.equal(customRate.usd, 0.0025);

    assert.throws(() => estimateTranscriptUsage({ transcriptBytes: -1 }), /non-negative/);
  });

  it('Red-to-Green: unguarded loop runs past ceiling without hook, while circuit breaker trips at each threshold', () => {
    const unguarded = runUnguardedLoop(80);
    assert.equal(unguarded.completed, 80);
    assert.equal(unguarded.haltedAt, undefined);

    const guarded = runUnguardedLoop(80, (step) =>
      evaluateCircuitBreaker({ toolCalls: step }, DEFAULT_EFFICIENCY_BUDGET, { toolName: 'edit_file' }),
    );
    assert.equal(guarded.completed, 49);
    assert.equal(guarded.haltedAt, 50);

    const byteTrip = evaluateCircuitBreaker({ transcriptBytes: 800_004 }, DEFAULT_EFFICIENCY_BUDGET, { toolName: 'run_command' });
    assert.equal(byteTrip.decision, 'block');
    assert.equal(byteTrip.code, 'EFFICIENCY_THRESHOLD_EXCEEDED');
    assert.equal(byteTrip.exitCode, 2);
    assert.equal(byteTrip.breached[0]?.dimension, 'tokens');

    const usdTrip = evaluateCircuitBreaker({ usd: 5.0 }, DEFAULT_EFFICIENCY_BUDGET, { toolName: 'run_command' });
    assert.equal(usdTrip.decision, 'block');
    assert.equal(usdTrip.exitCode, 2);
    assert.equal(usdTrip.breached[0]?.dimension, 'usd');

    const retryTrip = evaluateCircuitBreaker({ consecutiveRetries: 3 }, DEFAULT_EFFICIENCY_BUDGET, { toolName: 'edit_file' });
    assert.equal(retryTrip.decision, 'block');
    assert.equal(retryTrip.exitCode, 2);
    assert.equal(retryTrip.breached[0]?.dimension, 'consecutiveRetries');

    const softWarn = evaluateCircuitBreaker({ toolCalls: 35 }, DEFAULT_EFFICIENCY_BUDGET, { toolName: 'edit_file' });
    assert.equal(softWarn.decision, 'warn');
    assert.equal(softWarn.code, 'EFFICIENCY_SOFT_WARN');
    assert.equal(softWarn.exitCode, 0);
    assert.ok(softWarn.stopAndAskPrompt && softWarn.stopAndAskPrompt.length > 0);
  });

  it('always allows allowlisted read-only and handoff tools (including enter_plan_mode) when over budget', () => {
    for (const toolName of DEFAULT_EFFICIENCY_BUDGET.allowlistedReadOnlyTools) {
      const res = evaluateCircuitBreaker(
        {
          tokens: 350_000,
          usd: 12.5,
          toolCalls: 99,
          consecutiveRetries: 5,
          subagentSpawns: 20,
        },
        DEFAULT_EFFICIENCY_BUDGET,
        { toolName },
      );
      assert.equal(res.decision, 'allow');
      assert.equal(res.code, 'OK');
      assert.equal(res.exitCode, 0);
      assert.equal(res.allowlistedToolBypassed, true);
      assert.ok(res.breached.length > 0);
    }
  });

  it('persists JSON budget state, unlocks a bounded window via budget raise, and re-arms at the next ceiling', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-budget-'));
    try {
      const statePath = path.join(dir, 'budget-state.json');
      const initial = loadBudgetState(statePath);
      assert.equal(initial.schemaVersion, '1.0');
      assert.equal(initial.grants.length, 0);

      const overLimit: BudgetState = {
        ...initial,
        counters: {
          tokens: 10_000,
          usd: 0.25,
          transcriptBytes: 0,
          toolCalls: 50,
          consecutiveRetries: 0,
          subagentSpawns: 1,
        },
      };
      saveBudgetState(statePath, overLimit);

      const blockedRes = await handleAgenticBudget(
        makeBudgetEvent([
          'hook',
          '--tool',
          'edit_file',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(blockedRes.ok, false);
      assert.equal(blockedRes.exitCode, 2);
      assert.equal(blockedRes.body.type, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const allowlistedRes = await handleAgenticBudget(
        makeBudgetEvent([
          'hook',
          '--tool',
          'enter_plan_mode',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(allowlistedRes.ok, true);
      assert.equal(allowlistedRes.exitCode, 0);

      const raiseRes = await handleAgenticBudget(
        makeBudgetEvent([
          'raise',
          '--add-calls',
          '15',
          '--reason',
          'finish verification',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(raiseRes.ok, true);
      assert.equal(raiseRes.exitCode, 0);

      const unlockedRes = await handleAgenticBudget(
        makeBudgetEvent([
          'hook',
          '--tool',
          'edit_file',
          '--calls',
          '60',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(unlockedRes.ok, true);
      assert.equal(unlockedRes.exitCode, 0);

      const reArmedRes = await handleAgenticBudget(
        makeBudgetEvent([
          'hook',
          '--tool',
          'edit_file',
          '--calls',
          '65',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(reArmedRes.ok, false);
      assert.equal(reArmedRes.exitCode, 2);
      assert.equal(reArmedRes.body.type, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const statusRes = await handleAgenticBudget(makeBudgetEvent(['status', '--state', statePath], dir));
      assert.equal(statusRes.ok, true);
      assert.match(statusRes.rawText ?? '', /BUDGET/);

      const resetRes = await handleAgenticBudget(makeBudgetEvent([
        'reset',
        '--state',
        statePath,
        '--json',
      ], dir));
      assert.equal(resetRes.ok, true);
      const afterReset = loadBudgetState(statePath);
      assert.equal(afterReset.windowExtension.extraCalls, 0);
      assert.equal(afterReset.counters.toolCalls, 0);

      assert.throws(() => raiseBudgetWindow(statePath, {}), /at least one positive delta/);
      resetBudgetState(statePath);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('supports transcript-bytes CLI check fallback and rejects invalid usage cleanly', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-budget-cli-'));
    try {
      const byteBlocked = await handleAgenticBudget(
        makeBudgetEvent([
          'check',
          '--transcript-bytes',
          '800004',
          '--tool',
          'write_file',
          '--json',
        ], dir),
      );
      assert.equal(byteBlocked.ok, false);
      assert.equal(byteBlocked.exitCode, 2);
      assert.equal(byteBlocked.body.type, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const badSub = await handleAgenticBudget(makeBudgetEvent(['unknown'], dir));
      assert.equal(badSub.ok, false);
      assert.equal(badSub.exitCode, 2);
      assert.equal(badSub.body.type, 'USAGE_ERROR');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
