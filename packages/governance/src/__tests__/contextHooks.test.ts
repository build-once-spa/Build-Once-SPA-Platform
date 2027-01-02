import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from '../config/merge/mergeConfig.ts';
import { formatContextHooksReport, validateContextHooks } from '../context/tools/contextHooks.ts';
import type { ContextHooksSettings } from '../context/tools/contextHooks.ts';

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-hooks-'));
}

function write(dir: string, rel: string, content: string, mode?: number): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content, mode === undefined ? undefined : { mode });
}

function hooksRepo(): string {
  const dir = tempDir();
  write(dir, '.githooks/pre-push', '#!/bin/sh\nexit 0\n', 0o755);
  write(dir, 'hooks/alpha.ts', 'export const alpha = 1;\n');
  write(dir, 'hooks/beta.ts', 'export const beta = 2;\n');
  write(
    dir,
    'hooks/hooks.json',
    JSON.stringify({
      alpha: {
        PreToolUse: [{
          matcher: 'run_command', hooks: [{
            type: 'command',
            command: 'node ./hooks/alpha.ts',
            timeout: 5,
          }]
        }]
      },
      beta: {
        PreToolUse: [{
          matcher: 'run_command', hooks: [{
            type: 'command',
            command: 'node ./hooks/beta.ts',
            timeout: 5,
          }]
        }]
      },
    }),
  );
  return dir;
}

function hooksSettings(overrides: Partial<ContextHooksSettings> = {}): ContextHooksSettings {
  return {
    git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
    agents: [
      {
        harness: 'opencode',
        specFile: 'hooks/hooks.json',
        scriptRoot: '.',
        expectedNames: ['alpha', 'beta'],
        requiredMatcher: 'run_command',
        requiredType: 'command',
        scriptPaths: { alpha: 'hooks/alpha.ts', beta: 'hooks/beta.ts' },
      },
    ],
    ...overrides,
  };
}

describe('context hooks validation engine', () => {
  it('should pass valid git hooks and agent hook specs with expected names and scripts', () => {
    const dir = hooksRepo();
    try {
      const report = validateContextHooks(dir, hooksSettings(), { readGitHooksPath: () => '.githooks' });
      assert.equal(report.ok, true);
      assert.ok(report.checked >= 4);
      assert.deepEqual(report.problems, []);
      assert.equal(formatContextHooksReport(report), `hooks: ${report.checked} checks, problems=0`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should report missing, inactive, non-executable, stale, and invalid hook contracts', () => {
    const dir = hooksRepo();
    try {
      fs.chmodSync(path.join(dir, '.githooks/pre-push'), 0o644);
      const base = validateContextHooks(
        dir,
        hooksSettings({ git: { hooksPath: '.githooks', files: ['.githooks/pre-push', '.githooks/missing'] } }),
        { readGitHooksPath: () => null },
      );
      assert.ok(base.problems.includes('INACTIVE git hooksPath "(unset)" (expected ".githooks")'));
      assert.ok(base.problems.includes('NOT EXECUTABLE git hook .githooks/pre-push'));
      assert.ok(base.problems.includes('MISSING git hook .githooks/missing'));

      write(dir, 'hooks/hooks.json', JSON.stringify({
        alpha: { PreToolUse: [{ matcher: 'other_matcher', hooks: [{ type: 'other', command: 'node ./hooks/alpha.ts' }] }] },
        beta: { PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node ./hooks/stale.ts' }] }] },
        empty: { PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node ./hooks/empty.ts' }] }] },
      }));
      write(dir, 'hooks/stale.ts', 'stale script\n');
      write(dir, 'hooks/empty.ts', '');
      const agent = validateContextHooks(
        dir,
        hooksSettings({
          git: null,
          agents: [{ ...hooksSettings().agents[0]!, expectedNames: ['alpha', 'beta', 'missing-hook'] }],
        }),
        { readGitHooksPath: () => '.githooks' },
      );
      assert.ok(agent.problems.includes('MISSING agent hook opencode/missing-hook'));
      assert.ok(agent.problems.includes('HOOK matcher mismatch opencode/alpha: expected "run_command"'));
      assert.ok(agent.problems.includes('HOOK type mismatch opencode/alpha: expected "command"'));
      assert.ok(agent.problems.includes('EMPTY hook script opencode/empty: ./hooks/empty.ts'));
      assert.ok(agent.problems.includes('STALE hook script opencode/beta: registered ./hooks/stale.ts, expected hooks/beta.ts'));

      fs.rmSync(path.join(dir, 'hooks/stale.ts'));
      const missingScript = validateContextHooks(dir, hooksSettings({ git: null }), { readGitHooksPath: () => '.githooks' });
      assert.ok(missingScript.problems.includes('MISSING hook script opencode/beta: ./hooks/stale.ts'));

      write(dir, 'hooks/hooks.json', 'not json');
      const invalidSpec = validateContextHooks(dir, hooksSettings({ git: null }), { readGitHooksPath: () => '.githooks' });
      assert.ok(invalidSpec.problems.includes('INVALID agent hooks spec hooks/hooks.json'));

      const missingSpec = validateContextHooks(
        dir,
        hooksSettings({ git: null, agents: [{ ...hooksSettings().agents[0]!, specFile: 'hooks/absent.json' }] }),
        { readGitHooksPath: () => '.githooks' },
      );
      assert.ok(missingSpec.problems.includes('MISSING agent hooks spec hooks/absent.json'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should merge aiContext.hooks defaults and replace agent settings on override', () => {
    assert.equal(DEFAULT_AI_CONTEXT_CONFIG.hooks, null);
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: {
        hooks: {
          git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
          agents: [{ harness: 'opencode', specFile: 'hooks/hooks.json', expectedNames: ['alpha'] }],
        },
      },
    });
    assert.deepEqual(merged.aiContext.hooks, {
      git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
      agents: [
        {
          harness: 'opencode',
          specFile: 'hooks/hooks.json',
          scriptRoot: '.',
          expectedNames: ['alpha'],
          scriptPaths: {},
        },
      ],
    });
    const replaced = mergeGovernanceConfig(merged, { aiContext: { hooks: { agents: [] } } });
    assert.deepEqual(replaced.aiContext.hooks, { git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] }, agents: [] });
  });
});
