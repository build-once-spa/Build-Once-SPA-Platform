import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

function setupWorkspace(config: unknown): { readonly repo: string; readonly home: string; readonly ws: string } {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-install-cli-'));
  const repo = path.join(base, 'repo');
  const home = path.join(base, 'home');
  const ws = path.join(base, 'workspace');
  fs.mkdirSync(repo, { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(ws, { recursive: true });

  fs.writeFileSync(path.join(repo, 'build-once-spa.config.json'), JSON.stringify(config), 'utf8');
  return { repo, home, ws };
}

test('returns exit 2 when aiContext.install is missing or targets protected settings', async () => {
  const missing = setupWorkspace({ aiContext: {} });
  const missingRes = await dispatchAgenticCli(['context', 'install'], { cwd: missing.repo });
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.exitCode, 2);

  const guarded = setupWorkspace({
    aiContext: {
      install: {
        homeDir: '../home',
        files: [{ from: 'src.md', to: '~/.gemini/antigravity-cli/settings.json' }],
      },
    },
  });
  fs.writeFileSync(path.join(guarded.repo, 'src.md'), '# data\n', 'utf8');
  const guardedRes = await dispatchAgenticCli(['context', 'install'], { cwd: guarded.repo });
  assert.equal(guardedRes.ok, false);
  assert.equal(guardedRes.exitCode, 2);
  assert.match(guardedRes.body.message, /protected/i);
});

test('supports dry-run, apply across opencode/gemini/registry, cleanupPaths, and --check drift detection', async () => {
  const { repo, home, ws } = setupWorkspace({ aiContext: {} });
  const legacyDir = path.join(home, '.gemini', 'config', 'context');
  fs.mkdirSync(path.join(repo, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'rules'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'modules'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'base-modules'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'skills', 'demo'), { recursive: true });
  fs.mkdirSync(legacyDir, { recursive: true });
  fs.writeFileSync(path.join(legacyDir, 'stale.md'), 'old\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'dist', 'AGENTS.global.md'), '# OpenCode\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'dist', 'GEMINI.global.md'), '# Gemini\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'rules', 'registry.json'), '{"rules":[]}\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'modules', 'core-rules.md'), '# Core Rules\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'base-modules', 'docs-tooling.md'), '# Docs Tooling\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'skills', 'demo', 'SKILL.md'), '# Demo Skill\n', 'utf8');

  fs.writeFileSync(
    path.join(repo, 'build-once-spa.config.json'),
    JSON.stringify({
      aiContext: {
        install: {
          homeDir: path.relative(repo, home),
          workspaceDir: path.relative(repo, ws),
          requiredSources: ['dist/AGENTS.global.md', 'rules/registry.json'],
          files: [
            { from: 'dist/AGENTS.global.md', harness: 'opencode' },
            { from: 'dist/GEMINI.global.md', harness: 'gemini' },
            { from: 'rules/registry.json', registryTarget: true },
          ],
          directories: [
            { from: 'skills', to: '~/.gemini/config/skills' },
            { from: 'modules', to: '~/.config/ai-context/modules' },
            { from: 'base-modules', to: '~/.config/ai-context/base-modules' },
          ],
          pointers: [{ path: 'TASKS.md', content: '# Pointer\n' }],
          cleanupPaths: ['~/.gemini/config/context'],
        },
      },
    }),
    'utf8',
  );

  const dryRes = await dispatchAgenticCli(['context', 'install', '--dry-run'], { cwd: repo });
  assert.equal(dryRes.ok, true);
  assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'AGENTS.md')), false);
  assert.equal(fs.existsSync(legacyDir), true);

  const applyRes = await dispatchAgenticCli(['context', 'install', '--json'], { cwd: repo });
  assert.equal(applyRes.ok, true);
  assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'AGENTS.md')), true);
  assert.equal(fs.existsSync(path.join(home, '.gemini', 'GEMINI.md')), true);
  assert.equal(fs.existsSync(path.join(home, '.config', 'ai-context', 'rules', 'registry.json')), true);
  assert.equal(fs.existsSync(path.join(home, '.config', 'ai-context', 'modules', 'core-rules.md')), true);
  assert.equal(fs.existsSync(path.join(home, '.config', 'ai-context', 'base-modules', 'docs-tooling.md')), true);
  assert.equal(fs.existsSync(path.join(ws, 'TASKS.md')), true);
  assert.equal(fs.existsSync(legacyDir), false);

  const checkClean = await dispatchAgenticCli(['context', 'install', '--check'], { cwd: repo });
  assert.equal(checkClean.ok, true);
  assert.equal(checkClean.statusCode, 200);

  fs.writeFileSync(path.join(home, '.config', 'ai-context', 'base-modules', 'docs-tooling.md'), '# Drifted Module\n', 'utf8');
  const checkModuleDrift = await dispatchAgenticCli(['context', 'install', '--check'], { cwd: repo });
  assert.equal(checkModuleDrift.ok, false);
  assert.equal(checkModuleDrift.exitCode, 1);
  fs.writeFileSync(path.join(repo, 'base-modules', 'docs-tooling.md'), '# Docs Tooling\n', 'utf8');
  await dispatchAgenticCli(['context', 'install', '--json'], { cwd: repo });

  fs.writeFileSync(path.join(home, '.config', 'opencode', 'AGENTS.md'), '# Drifted\n', 'utf8');
  const checkDrift = await dispatchAgenticCli(['context', 'install', '--check'], { cwd: repo });
  assert.equal(checkDrift.ok, false);
  assert.equal(checkDrift.exitCode, 1);
});
