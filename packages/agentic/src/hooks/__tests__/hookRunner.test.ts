import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { saveBudgetState, createEmptyBudgetState } from '#agentic/budget/budgetState';
import { handleAgenticHooks } from '#agentic/cli/handlers/hooksController';
import { createAgenticServices, parseAgenticFlags } from '#agentic/cli/router';
import type { AgenticCliEvent } from '#agentic/cli/types';
import { runAgenticHook } from '../hookRunner.ts';

function makeHooksEvent(argv: readonly string[], cwd: string): AgenticCliEvent {
  const args: string[] = [];
  for (const token of argv) {
    if (token.startsWith('--')) break;
    args.push(token);
  }
  return {
    command: 'hooks',
    args,
    flags: parseAgenticFlags(argv.slice(args.length)),
    cwd,
    services: createAgenticServices(),
  };
}

describe('#394 Agentic Hook Runner & CLI', () => {
  it('enforces circuit-breaker pre-tool gate and allows allowlisted handoff tools', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-hooks-tool-'));
    try {
      const blocked = await runAgenticHook({
        kind: 'pre-tool',
        rootDir: dir,
        toolName: 'edit_file',
        counters: { consecutiveRetries: 3 },
      });
      assert.equal(blocked.schemaVersion, '1.0');
      assert.equal(blocked.ok, false);
      assert.equal(blocked.exitCode, 2);
      assert.equal(blocked.dimensions.length, 1);
      assert.equal(blocked.dimensions[0]?.dimension, 'circuit-breaker');
      assert.equal(blocked.findings[0]?.code, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const allowed = await runAgenticHook({
        kind: 'pre-tool',
        rootDir: dir,
        toolName: 'enter_plan_mode',
        counters: { consecutiveRetries: 3 },
      });
      assert.equal(allowed.ok, true);
      assert.equal(allowed.exitCode, 0);
      assert.equal(allowed.circuitBreaker?.allowlistedToolBypassed, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects secrets and workstation paths in pre-commit scans and composes injectable runners', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-hooks-commit-'));
    try {
      const leakyFile = path.join(dir, 'sample.ts');
      const syntheticHomePath = ['', 'Users', 'example-user', 'secret'].join('/');
      fs.writeFileSync(leakyFile, `const localPath = "${syntheticHomePath}";\n`, 'utf8');

      const failedScan = await runAgenticHook({
        kind: 'pre-commit',
        rootDir: dir,
        stagedFiles: ['sample.ts'],
      });
      assert.equal(failedScan.ok, false);
      assert.equal(failedScan.exitCode, 1);
      assert.equal(failedScan.findings[0]?.code, 'WORKSTATION_PATH_DETECTED');
      assert.equal(failedScan.findings[0]?.dimension, 'privacy-scan');

      const customPass = await runAgenticHook({
        kind: 'pre-push',
        rootDir: dir,
        stagedFiles: ['sample.ts'],
        commitMessage: 'feat: add clean hook runner (#394)',
        runners: {
          secretPrivacyScan: () => ({
            dimension: 'privacy-scan',
            ok: true,
            exitCode: 0,
            summary: 'injected clean',
            findings: [],
          }),
          stagedLintCheck: () => ({
            dimension: 'staged-lint',
            ok: true,
            exitCode: 0,
            summary: 'injected lint clean',
            findings: [],
          }),
          attributionCheck: () => ({
            dimension: 'attribution',
            ok: true,
            exitCode: 0,
            summary: 'injected attribution clean',
            findings: [],
          }),
        },
      });
      assert.equal(customPass.ok, true);
      assert.equal(customPass.exitCode, 0);
      assert.equal(customPass.dimensions.length, 3);

      const lintFail = await runAgenticHook({
        kind: 'pr-check',
        rootDir: dir,
        counters: { toolCalls: 5 },
        runners: {
          secretPrivacyScan: () => ({
            dimension: 'privacy-scan',
            ok: true,
            exitCode: 0,
            summary: 'clean',
            findings: [],
          }),
          stagedLintCheck: () => ({
            dimension: 'staged-lint',
            ok: false,
            exitCode: 1,
            summary: 'lint error',
            findings: [{ code: 'ESLINT_ERR', severity: 'error', message: 'Unused import' }],
          }),
          attributionCheck: () => ({
            dimension: 'attribution',
            ok: true,
            exitCode: 0,
            summary: 'clean',
            findings: [],
          }),
        },
      });
      assert.equal(lintFail.ok, false);
      assert.equal(lintFail.exitCode, 1);
      assert.equal(lintFail.dimensions.length, 4);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('handles CLI hooks run and hooks check subcommands including persisted budget state', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-hooks-cli-'));
    try {
      const checkClean = await handleAgenticHooks(makeHooksEvent(['check'], dir));
      assert.equal(checkClean.ok, true);
      assert.equal(checkClean.exitCode, 0);
      assert.match(checkClean.rawText ?? '', /^HOOKS pre-commit PASS/);

      const statePath = path.join(dir, 'budget-state.json');
      const base = createEmptyBudgetState(() => new Date('2026-12-27T20:00:00Z'));
      saveBudgetState(statePath, {
        ...base,
        counters: { ...base.counters, toolCalls: 50 },
      });

      const cliBlocked = await handleAgenticHooks(
        makeHooksEvent([
          'run',
          '--kind',
          'pre-tool',
          '--tool',
          'edit_file',
          '--state',
          statePath,
          '--json',
        ], dir),
      );
      assert.equal(cliBlocked.ok, false);
      assert.equal(cliBlocked.exitCode, 2);
      assert.equal(cliBlocked.body.type, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const badKind = await handleAgenticHooks(makeHooksEvent(['run', '--kind', 'bogus'], dir));
      assert.equal(badKind.ok, false);
      assert.equal(badKind.exitCode, 2);
      assert.equal(badKind.body.type, 'USAGE_ERROR');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
