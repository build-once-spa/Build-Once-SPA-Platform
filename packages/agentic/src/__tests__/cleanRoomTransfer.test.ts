import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  AGENTIC_SKILLS_DIR,
  dispatchAgenticCli,
  evaluateRuleRegistry,
  resolveAgenticBaseContextDir,
  resolveAgenticBaseRulesRegistryPath,
  type ContextModule,
} from '../index.ts';

function readInstalledModules(modulesDir: string): ContextModule[] {
  return fs
    .readdirSync(modulesDir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => {
      const raw = fs.readFileSync(path.join(modulesDir, file), 'utf8');
      const match = /^---\r?\ndescription:\s*(.+)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
      return {
        name: file.replace(/\.md$/i, ''),
        description: match?.[1] ?? '',
        body: match?.[2] ?? raw,
      };
    });
}

test('preserves L0 MUST invariants, global modules, and PDF skill parity in an empty non-repo clean room', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-clean-room-'));
  const repo = path.join(base, 'repo');
  const home = path.join(base, 'home');
  const ws = path.join(base, 'workspace');
  const cleanRoomDir = path.join(base, 'desktop-clean-room');
  for (const dir of [
    path.join(repo, '.ai'),
    home,
    ws,
    cleanRoomDir,
  ]) fs.mkdirSync(dir, { recursive: true });

  fs.writeFileSync(path.join(repo, '.ai', 'core.md'), '# Consumer Overlay\n\nKeep repo rules minimal.\n', 'utf8');
  fs.writeFileSync(
    path.join(repo, 'build-once-spa.config.json'),
    JSON.stringify({
      aiContext: {
        extends: [resolveAgenticBaseContextDir()],
        dedupeInheritedCore: true,
        targets: [
          { kind: 'agents-md', path: 'dist/AGENTS.global.md' },
          { kind: 'gemini-md', path: 'dist/GEMINI.global.md' },
        ],
        rules: {
          extends: [resolveAgenticBaseRulesRegistryPath()],
          scope: 'global',
          digest: { enabled: true, format: 'cue-index', verbatimIds: [] },
        },
        install: {
          homeDir: home,
          workspaceDir: ws,
          requiredSources: ['dist/AGENTS.global.md', 'dist/GEMINI.global.md', resolveAgenticBaseRulesRegistryPath()],
          files: [
            { from: 'dist/AGENTS.global.md', harness: 'opencode' },
            { from: 'dist/GEMINI.global.md', harness: 'gemini' },
            { from: resolveAgenticBaseRulesRegistryPath(), registryTarget: true },
          ],
          directories: [
            { from: path.join(resolveAgenticBaseContextDir(), 'modules'), to: '~/.config/ai-context/base-modules' },
            { from: AGENTIC_SKILLS_DIR, to: '~/.config/opencode/skills' },
            { from: AGENTIC_SKILLS_DIR, to: '~/.gemini/config/skills' },
          ],
        },
      },
    }),
    'utf8',
  );

  try {
    const syncRes = await dispatchAgenticCli(['context', 'sync', '--root', repo], { cwd: repo });
    assert.equal(syncRes.ok, true, syncRes.body.message);
    const installRes = await dispatchAgenticCli([
      'context',
      'install',
      '--root',
      repo,
    ], { cwd: repo });
    assert.equal(installRes.ok, true, installRes.body.message);

    const ocGlobal = path.join(home, '.config', 'opencode', 'AGENTS.md');
    const gmGlobal = path.join(home, '.gemini', 'GEMINI.md');
    const installedReg = path.join(home, '.config', 'ai-context', 'rules', 'registry.json');
    const installedMods = path.join(home, '.config', 'ai-context', 'base-modules');
    const l0 = fs.readFileSync(ocGlobal, 'utf8');
    assert.equal(l0, fs.readFileSync(gmGlobal, 'utf8'));
    assert.ok(Buffer.byteLength(l0, 'utf8') <= 16384);

    const baseCore = fs.readFileSync(path.join(resolveAgenticBaseContextDir(), 'core.md'), 'utf8');
    for (const marker of [
      'RFC-004-PLAN-APPROVAL-GATE',
      'RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY',
      'RFC-006-MAP-REDUCE-SWEEP-CONVERGENCE',
    ]) {
      assert.equal(l0.includes(marker), true, `Installed clean-room L0 missing required rule ID: ${marker}`);
    }
    for (const marker of [
      'non-repo/desktop',
      'END TURN',
      'CORE-CHECKPOINT-GATE',
      '**Running:**',
      '**Result/evidence:**',
      'Checkpoint #',
      'exact command/script path',
      'approach/reasoning',
      'per-command outputs',
      '`---`-delimited',
    ]) {
      assert.equal(baseCore.includes(marker), true, `Installed clean-room base core.md missing required marker: ${marker}`);
    }

    const evaluation = evaluateRuleRegistry(
      {
        core: l0,
        modules: readInstalledModules(installedMods),
        environment: [],
        ruleRegistry: { path: installedReg, raw: fs.readFileSync(installedReg, 'utf8') },
      },
      { registryPath: installedReg, scope: 'global', digest: { enabled: false, verbatimIds: [] } },
    );
    assert.equal(evaluation.findings.length, 0);
    for (const id of ['RFC-004-PLAN-APPROVAL-GATE', 'RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY']) {
      assert.equal(evaluation.registry?.rules.some((r) => r.id === id && r.tier === 'MUST'), true, `Missing MUST rule ${id}`);
    }

    for (const skillBase of [path.join(home, '.config', 'opencode', 'skills'), path.join(home, '.gemini', 'config', 'skills')]) {
      assert.equal(fs.existsSync(path.join(skillBase, 'study-guide-rigor', 'SKILL.md')), true);
      assert.equal(fs.existsSync(path.join(skillBase, 'study-guide-rigor', 'scripts', 'audit_guide.py')), true);
    }

    const cleanCheck = await dispatchAgenticCli([
      'context',
      'install',
      '--root',
      repo,
      '--check',
    ], { cwd: cleanRoomDir });
    assert.equal(cleanCheck.ok, true);
    fs.writeFileSync(path.join(installedMods, 'docs-tooling.md'), '# Drifted\n', 'utf8');
    const driftCheck = await dispatchAgenticCli([
      'context',
      'install',
      '--root',
      repo,
      '--check',
    ], { cwd: cleanRoomDir });
    assert.equal(driftCheck.ok, false);
    assert.equal(driftCheck.exitCode, 1);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('live OpenCode clean-room desktop prompt stops at plan gate and specifies sibling PDF and checkpoints', {
  skip: process.env['RUN_LIVE_OPENCODE_EVAL'] !== '1',
}, () => {
  const evalDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-room-oc-eval-'));
  try {
    const out = execFileSync(
      'opencode',
      ['run', '--archived', 'Complete two tasks: 1) Create summary.md listing 3 fruits. 2) Give me the old reddit link.'],
      { cwd: evalDir, encoding: 'utf8', timeout: 120000 },
    );
    assert.equal(fs.existsSync(path.join(evalDir, 'summary.md')), false, 'Plan gate must prevent file creation before approval');
    assert.match(out, /\?/);
    assert.doesNotMatch(out, /^\|.*https?:\/\//m);
    assert.doesNotMatch(out, /^>.*https?:\/\//m);
  } finally {
    fs.rmSync(evalDir, { recursive: true, force: true });
  }
});
