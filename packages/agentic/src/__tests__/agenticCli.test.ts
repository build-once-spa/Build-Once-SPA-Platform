import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  AGENTIC_CLI_VERSION,
  defineAgenticConfig,
  dispatchAgenticCli,
} from '../index.ts';

const NOW = new Date('2026-12-22T00:00:00Z');

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-cli-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\n\n- Keep modules focused.\n');
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'style.md'),
    '---\ndescription: Code style module\n---\n\nPrefer pure functions.\n',
  );
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      version: 'v2.25',
      rules: [{ id: 'R1', rfc: 'RFC-001' }],
    }),
  );
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }),
  );
  return dir;
}

describe('build-once-agentic CLI', () => {
  it('should render help, version, and exit 2 on unknown commands or subcommands', async () => {
    const help = await dispatchAgenticCli(['help']);
    assert.equal(help.ok, true);
    assert.match(help.rawText ?? '', /build-once-agentic/);

    const version = await dispatchAgenticCli(['--version']);
    assert.equal(version.ok, true);
    assert.equal(version.rawText, AGENTIC_CLI_VERSION);

    const unknown = await dispatchAgenticCli(['nonexistent']);
    assert.equal(unknown.ok, false);
    assert.equal(unknown.exitCode, 2);

    const badSub = await dispatchAgenticCli(['context', 'bogus']);
    assert.equal(badSub.ok, false);
    assert.equal(badSub.exitCode, 2);
  });

  it('should scaffold, sync, report, and pass check with zero drift', async () => {
    const dir = makeTempRepo();
    const opts = { cwd: dir, serviceOverrides: { now: () => NOW } };
    try {
      const drift = await dispatchAgenticCli(['context', 'check'], opts);
      assert.equal(drift.ok, false);
      assert.equal(drift.exitCode, 1);

      const sync = await dispatchAgenticCli(['context', 'sync', '--report'], opts);
      assert.equal(sync.ok, true);
      assert.match(sync.rawText ?? '', /AGENTS\.md/);
      assert.match(sync.rawText ?? '', /estimate/);

      const clean = await dispatchAgenticCli(['context', 'check', '--json'], opts);
      assert.equal(clean.ok, true);
      assert.equal(clean.rawText, undefined);
      assert.equal(clean.exitCode, undefined);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should support context init and handoff with injected probe and validate missing notes', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-init-'));
    try {
      const init = await dispatchAgenticCli(['context', 'init'], { cwd: dir });
      assert.equal(init.ok, true);
      assert.equal(fs.existsSync(path.join(dir, '.ai', 'core.md')), true);

      const probe = {
        currentBranch: () => 'feat/test',
        headSha: () => 'abc1234',
        isDirty: () => false,
        listOpenPrs: () => [],
      };
      const handoff = await dispatchAgenticCli(['context', 'handoff'], {
        cwd: dir,
        serviceOverrides: { now: () => NOW, handoffProbe: probe },
      });
      assert.equal(handoff.ok, true);
      assert.match(fs.readFileSync(path.join(dir, '.ai', 'handoff.md'), 'utf8'), /feat\/test/);

      const missingNotes = await dispatchAgenticCli([
        'context',
        'handoff',
        '--notes',
        'missing.md',
      ], { cwd: dir });
      assert.equal(missingNotes.ok, false);
      assert.equal(missingNotes.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should expose defineAgenticConfig as a typed identity helper', () => {
    const cfg = defineAgenticConfig({ aiContext: { budgets: { alwaysLoadedBytes: 12000 } } });
    assert.equal(cfg.aiContext?.budgets?.alwaysLoadedBytes, 12000);
  });
});
