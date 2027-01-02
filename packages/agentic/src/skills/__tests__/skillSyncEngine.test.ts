import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ProtectedHarnessSettingsError } from '#agentic/harnessConfig/protectedBoundary';
import {
  bootstrapSkillStore,
  exposeSkills,
  runSkillsDoctor,
  syncSkills,
} from '../skillSyncEngine.ts';

const makeSkill = (base: string, name: string, extra = ''): void => {
  fs.mkdirSync(path.join(base, name), { recursive: true });
  fs.writeFileSync(path.join(base, name, 'SKILL.md'), `---\nname: ${name}\ndescription: Skill ${name}\n${extra}---\n# ${name}\n`);
};

describe('skills/skillSyncEngine (#481)', () => {
  it('bootstraps store and exposes user/project copy/symlink with prune, check, compat, and protected guard', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ssync-'));
    try {
      const home = path.join(tmp, 'home');
      const proj = path.join(tmp, 'proj');
      const fromDir = path.join(tmp, 'from');
      const storeDir = path.join(tmp, 'store');
      const dry = bootstrapSkillStore({
        storeDir,
        registry: 'https://registry.example.test',
        dryRun: true,
      });
      assert.equal(dry.ok && !fs.existsSync(storeDir) && dry.command.includes('--ignore-scripts'), true);
      const calls: Array<{ args: readonly string[] }> = [];
      const res = bootstrapSkillStore({
        storeDir,
        packages: ['@build-once-spa/governance'],
        runCommand: (_c, args) => {
          calls.push({ args });
          return {
            status: 0,
            stdout: '',
            stderr: '',
          };
        },
      });
      assert.equal(res.ok && fs.existsSync(path.join(storeDir, 'package.json')), true);
      assert.deepEqual(calls[0]?.args.slice(0, 5), [
        'install',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--no-save',
      ]);
      makeSkill(fromDir, 'alpha');
      makeSkill(fromDir, 'oc-only', 'compatibility:\n  harnesses: [opencode]\n');
      fs.mkdirSync(path.join(fromDir, 'alpha', '__pycache__'), { recursive: true });
      fs.writeFileSync(path.join(fromDir, 'alpha', '__pycache__', 'helper.cpython-312.pyc'), 'pyc');
      fs.writeFileSync(path.join(fromDir, 'alpha', 'stray.pyc'), 'pyc');
      fs.mkdirSync(path.join(proj, '.agents/skills/stale'), { recursive: true });
      fs.writeFileSync(path.join(proj, '.agents/skills/stale/SKILL.md'), '# stale\n');
      const pRes = exposeSkills({
        rootDir: proj,
        projectDir: proj,
        homeDir: home,
        fromDirs: [fromDir],
        harnesses: ['opencode', 'agents'],
        scope: 'project',
        mode: 'symlink',
        prune: true,
      });
      assert.equal(pRes.ok && fs.lstatSync(path.join(proj, '.opencode/skills/alpha')).isSymbolicLink(), true);
      assert.deepEqual([...(pRes.targets.find((t) => t.harness === 'opencode')?.exposed ?? [])].sort(), ['alpha', 'oc-only']);
      assert.deepEqual(pRes.targets.find((t) => t.harness === 'agents')?.skipped.map((s) => s.name), ['oc-only']);
      assert.deepEqual(pRes.targets.find((t) => t.harness === 'agents')?.pruned, ['stale']);
      const uRes = syncSkills({
        rootDir: proj,
        projectDir: proj,
        homeDir: home,
        fromDirs: [fromDir],
        harnesses: ['opencode', 'agents'],
        scope: 'user',
        mode: 'copy',
      });
      assert.equal(uRes.ok && fs.existsSync(path.join(home, '.config/opencode/skills/alpha/SKILL.md')) && !fs.existsSync(path.join(home, '.config/opencode/skills/alpha/__pycache__')) && !fs.existsSync(path.join(home, '.config/opencode/skills/alpha/stray.pyc')) && fs.existsSync(path.join(home, '.agents/skills/alpha/SKILL.md')) && !fs.existsSync(path.join(home, '.config/opencode/opencode.json')) && exposeSkills({
        rootDir: proj,
        projectDir: proj,
        homeDir: home,
        fromDirs: [fromDir],
        harnesses: ['opencode'],
        scope: 'user',
        mode: 'copy',
        check: true,
      }).ok && !runSkillsDoctor({
        rootDir: proj,
        homeDir: home,
        storeDir: path.join(tmp, 'empty'),
        strict: true,
      }).ok, true);
      assert.throws(() => exposeSkills({
        rootDir: proj,
        fromDirs: [fromDir],
        targetDir: path.join(home, '.gemini/antigravity-cli/settings.json'),
      }), ProtectedHarnessSettingsError);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
