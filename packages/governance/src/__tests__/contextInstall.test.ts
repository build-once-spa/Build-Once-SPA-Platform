import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  CONTEXT_REGISTRY_INSTALL_TARGET,
  applyContextInstallPlan,
  computeContextInstallDrift,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
  type ContextInstallPlan,
} from '../context/index.ts';

function tempRoot(): string {
  return mkdtempSync(join(tmpdir(), 'ctx-install-'));
}

function write(file: string, content: string | Buffer): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

describe('context install harness target matrix', () => {
  it('should map every supported harness to one verified global or workspace target', () => {
    assert.equal(CONTEXT_HARNESS_INSTALL_TARGETS.length, 6);
    const harnesses = CONTEXT_HARNESS_INSTALL_TARGETS.map((target) => target.harness);
    assert.deepEqual([...harnesses].sort(), [
      'claude',
      'codex',
      'copilot',
      'cursor',
      'gemini',
      'opencode',
    ]);
    const workspaceOnly = CONTEXT_HARNESS_INSTALL_TARGETS.filter((target) => target.scope === 'workspace').map((target) => target.harness);
    assert.deepEqual(workspaceOnly.sort(), ['copilot', 'cursor']);
    assert.deepEqual(CONTEXT_HARNESS_INSTALL_TARGETS.find((target) => target.harness === 'claude')?.optionalDir, '.claude');
    assert.equal(CONTEXT_REGISTRY_INSTALL_TARGET.path, '.config/ai-context/rules/registry.json');
  });

  it('should resolve harness + registry paths from injectable home/workspace roots', () => {
    const roots = { homeDir: '/tmp/install-home', workspaceDir: '/tmp/install-workspace' };
    assert.equal(resolveHarnessInstallTarget('opencode', roots).path, resolve(roots.homeDir, '.config/opencode/AGENTS.md'));
    assert.equal(resolveHarnessInstallTarget('codex', roots).path, resolve(roots.homeDir, '.codex/AGENTS.md'));
    assert.equal(resolveHarnessInstallTarget('gemini', roots).path, resolve(roots.homeDir, '.gemini/GEMINI.md'));
    const claude = resolveHarnessInstallTarget('claude', roots);
    assert.equal(claude.path, resolve(roots.homeDir, '.claude/CLAUDE.md'));
    assert.equal(claude.optionalDir, resolve(roots.homeDir, '.claude'));
    assert.equal(resolveHarnessInstallTarget('cursor', roots).path, resolve(roots.workspaceDir, '.cursor/rules/core.mdc'));
    assert.equal(resolveHarnessInstallTarget('copilot', roots).path, resolve(roots.workspaceDir, '.github/copilot-instructions.md'));
    assert.equal(resolveRegistryInstallPath(roots), resolve(roots.homeDir, '.config/ai-context/rules/registry.json'));
  });
});

describe('context install drift and apply engine', () => {
  it('should compute deterministic drift, honor optional dirs, apply idempotently, and preserve byte equality', () => {
    const dir = tempRoot();
    try {
      const source = join(dir, 'src');
      const dest = join(dir, 'dest');
      const optionalDir = join(dir, 'optional-home');
      const optionalTarget = join(optionalDir, 'CLAUDE.md');

      write(join(source, 'GEMINI.global.md'), '<!-- rfc-pin: manifest=v2.42 -->\nglobal\n');
      write(join(source, 'CLAUDE.global.md'), 'claude global\n');
      write(join(source, 'portable.bin'), Buffer.from([0, 1, 2, 255]));
      write(join(source, 'skills', 'demo', 'SKILL.md'), 'skill content\n');
      write(join(source, 'skills', 'demo', 'scripts', 'run.sh'), 'echo hi\n');
      const pointerPath = join(dest, 'TASKS.md');
      const plan: ContextInstallPlan = {
        files: [
          { from: join(source, 'GEMINI.global.md'), to: join(dest, 'GEMINI.md') },
          { from: join(source, 'portable.bin'), to: join(dest, 'portable.bin') },
          { from: join(source, 'CLAUDE.global.md'), to: optionalTarget, optionalDir },
        ],
        directories: [{ from: join(source, 'skills'), to: join(dest, 'skills') }],
        pointers: [{ path: pointerPath, content: '# Tasks\n\nPointer.\n' }],
      };

      const missing = computeContextInstallDrift(plan);
      assert.equal(missing.ok, false);
      assert.ok(missing.drift.some((item) => item.kind === 'missing-installed-file' && item.path === join(dest, 'GEMINI.md')));
      assert.ok(missing.drift.some((item) => item.kind === 'missing-directory-file' && item.path.endsWith('SKILL.md')));
      assert.ok(missing.drift.some((item) => item.kind === 'missing-pointer' && item.path === pointerPath));
      assert.ok(!missing.drift.some((item) => item.path === optionalTarget), 'optional dir absent => skipped');

      const dry = applyContextInstallPlan(plan, { dryRun: true });
      assert.ok(dry.written > 0);
      assert.equal(existsSync(join(dest, 'GEMINI.md')), false, 'dry-run must not write');

      const applied = applyContextInstallPlan(plan);
      assert.ok(applied.written >= 5);
      assert.equal(readFileSync(join(dest, 'portable.bin')).equals(Buffer.from([
        0,
        1,
        2,
        255,
      ])), true);
      assert.match(readFileSync(join(dest, 'GEMINI.md'), 'utf8'), /manifest=v2\.42/);
      assert.equal(readFileSync(pointerPath, 'utf8'), '# Tasks\n\nPointer.\n');
      assert.equal(computeContextInstallDrift(plan).ok, true);

      const again = applyContextInstallPlan(plan);
      assert.equal(again.written, 0, 'second apply should be idempotent');

      writeFileSync(join(dest, 'GEMINI.md'), 'stale\n');
      const stale = computeContextInstallDrift(plan);
      assert.ok(stale.drift.some((item) => item.kind === 'stale-installed-file'));

      mkdirSync(optionalDir, { recursive: true });
      const withOptional = computeContextInstallDrift(plan);
      assert.ok(withOptional.drift.some((item) => item.kind === 'canonical-source-missing' || item.kind === 'missing-installed-file'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should report canonical-source-missing and stale-pointer deterministically', () => {
    const dir = tempRoot();
    try {
      const pointerPath = join(dir, 'pointer.md');
      writeFileSync(pointerPath, 'old\n');
      const plan: ContextInstallPlan = {
        files: [{ from: join(dir, 'missing.md'), to: join(dir, 'dest.md') }],
        pointers: [{ path: pointerPath, content: 'new\n' }],
      };
      const report = computeContextInstallDrift(plan);
      assert.ok(report.drift.some((item) => item.kind === 'canonical-source-missing'));
      assert.ok(report.drift.some((item) => item.kind === 'stale-pointer'));
      assert.equal(computeContextInstallDrift(plan).ok, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
