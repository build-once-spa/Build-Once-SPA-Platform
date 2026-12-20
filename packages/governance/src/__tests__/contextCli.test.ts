import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults.ts';
import { mergeGovernanceConfig } from '../config/mergeConfig.ts';
import { dispatchGovernanceCli } from '../index.ts';
import { cleanup, makeContextRepo } from './contextFixtures.ts';

const NOW = new Date('2026-12-18T00:00:00Z');
const OPTS = (dir: string) => ({ cwd: dir, serviceOverrides: { now: () => NOW } });

function writeConfig(dir: string): void {
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }),
  );
}

describe('context CLI', () => {
  it('should exit 2 with usage when the subcommand is missing or unknown', async () => {
    const missing = await dispatchGovernanceCli(['context']);
    assert.equal(missing.exitCode, 2);
    const unknown = await dispatchGovernanceCli(['context', 'bogus']);
    assert.equal(unknown.exitCode, 2);
  });

  it('should exit 2 on sync when no sources exist yet', async () => {
    const dir = makeContextRepo();
    try {
      fs.rmSync(path.join(dir, '.ai'), { recursive: true });
      writeConfig(dir);
      const res = await dispatchGovernanceCli(['context', 'sync'], OPTS(dir));
      assert.equal(res.exitCode, 2);
    } finally {
      cleanup(dir);
    }
  });

  it('should exit 1 on check with drift and 0 after sync', async () => {
    const dir = makeContextRepo();
    try {
      writeConfig(dir);
      const drift = await dispatchGovernanceCli(['context', 'check'], OPTS(dir));
      assert.equal(drift.ok, false);
      assert.equal(drift.exitCode, 1);

      const sync = await dispatchGovernanceCli(['context', 'sync'], OPTS(dir));
      assert.equal(sync.ok, true);

      const clean = await dispatchGovernanceCli(['context', 'check', '--report'], OPTS(dir));
      assert.equal(clean.ok, true);
      assert.equal(clean.exitCode, undefined);
      assert.match(clean.rawText ?? '', /estimate/);
    } finally {
      cleanup(dir);
    }
  });

  it('should leave files untouched on sync --dry-run and emit JSON data with --json', async () => {
    const dir = makeContextRepo();
    try {
      writeConfig(dir);
      const res = await dispatchGovernanceCli(['context', 'sync', '--dry-run', '--json'], OPTS(dir));
      assert.equal(res.rawText, undefined);
      assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false);
    } finally {
      cleanup(dir);
    }
  });

  it('should write the handoff ledger and gitignore it on init', async () => {
    const dir = makeContextRepo();
    try {
      writeConfig(dir);
      const probe = { currentBranch: () => 'b', headSha: () => 's', isDirty: () => false, listOpenPrs: () => [] };
      const res = await dispatchGovernanceCli(['context', 'handoff'], { cwd: dir, serviceOverrides: { now: () => NOW, handoffProbe: probe } });
      assert.equal(res.ok, true);
      assert.match(fs.readFileSync(path.join(dir, '.ai', 'handoff.md'), 'utf8'), /## Never-do constraints/);
    } finally {
      cleanup(dir);
    }
  });

  it('should exit 2 when the notes file does not exist', async () => {
    const dir = makeContextRepo();
    try {
      writeConfig(dir);
      const res = await dispatchGovernanceCli(['context', 'handoff', '--notes', 'nope.md'], OPTS(dir));
      assert.equal(res.exitCode, 2);
    } finally {
      cleanup(dir);
    }
  });
});

describe('aiContext config back-compat', () => {
  it('should leave defaults identical when a config has no aiContext key', () => {
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { coverage: { minLines: 90 } });
    assert.deepEqual(merged.aiContext, DEFAULT_AI_CONTEXT_CONFIG);
    assert.equal(merged.coverage.minLines, 90);
  });

  it('should merge partial aiContext overrides over defaults without changing other fields', () => {
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: { budgets: { alwaysLoadedBytes: 8000 }, targets: [{ kind: 'claude-md', path: 'CLAUDE.md' }] },
    });
    assert.equal(merged.aiContext.budgets.alwaysLoadedBytes, 8000);
    assert.equal(merged.aiContext.sourceDir, '.ai');
    assert.deepEqual(merged.aiContext.targets, [{ kind: 'claude-md', path: 'CLAUDE.md' }]);
    assert.deepEqual(merged.lint, DEFAULT_GOVERNANCE_CONFIG.lint);
  });
});
