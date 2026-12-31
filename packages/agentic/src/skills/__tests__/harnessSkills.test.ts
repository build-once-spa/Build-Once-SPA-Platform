import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { listBundledSkills } from '../bundleSkills.ts';
import { parseSkillFrontmatter } from '../frontmatter.ts';
import {
  installBundledSkillsForHarnesses,
  resolveHarnessSkillsDir,
} from '../harnessSkills.ts';

describe('skills/harnessSkills (#442)', () => {
  it('resolves harness skills directories from DEFAULT_HARNESS_CONFIG_REGISTRY and installs idempotently', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hskills-'));
    try {
      assert.equal(resolveHarnessSkillsDir('opencode', home), path.join(home, '.config', 'opencode', 'skills'));
      assert.equal(resolveHarnessSkillsDir('agy', home), path.join(home, '.gemini', 'config', 'skills'));
      assert.throws(() => resolveHarnessSkillsDir('nonexistent', home), /Unknown harness/);

      const firstSkill = listBundledSkills()[0]?.name;
      assert.ok(firstSkill);

      const dry = installBundledSkillsForHarnesses({
        harnesses: ['opencode'],
        homeDir: home,
        skills: [firstSkill],
        dryRun: true,
      });
      assert.equal(dry.ok, true);
      assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'skills', firstSkill, 'SKILL.md')), false);

      const checkBefore = installBundledSkillsForHarnesses({
        harnesses: ['opencode', 'claude-code'],
        homeDir: home,
        skills: [firstSkill],
        check: true,
      });
      assert.equal(checkBefore.ok, false);
      assert.deepEqual(checkBefore.targets[0]?.report.drifted, [firstSkill]);

      const installed = installBundledSkillsForHarnesses({
        harnesses: ['opencode', 'claude-code'],
        homeDir: home,
        skills: [firstSkill],
      });
      assert.equal(installed.ok, true);
      assert.deepEqual(installed.targets[0]?.report.installed, [firstSkill]);

      const checkAfter = installBundledSkillsForHarnesses({
        harnesses: ['opencode', 'claude-code'],
        homeDir: home,
        skills: [firstSkill],
        check: true,
      });
      assert.equal(checkAfter.ok, true);
      assert.deepEqual(checkAfter.targets[0]?.report.upToDate, [firstSkill]);
      assert.equal(fs.existsSync(path.join(home, '.agents', 'skills', firstSkill, 'SKILL.md')), true);

      const fiveHarnesses = installBundledSkillsForHarnesses({
        harnesses: ['agy', 'opencode', 'claude', 'codex', 'copilot'],
        homeDir: home,
        skills: [firstSkill],
      });
      assert.equal(fiveHarnesses.ok, true);
      assert.equal(fiveHarnesses.targets.some((t) => t.harness === 'agents'), true);
      assert.equal(fiveHarnesses.targets.some((t) => t.harness === 'claude-code'), true);

      const dailySweSkills = [
        'codebase-archaeology',
        'design-doc-authoring',
        'incident-triage-and-postmortem',
        'pr-review-assist',
      ] as const;
      const sweInstall = installBundledSkillsForHarnesses({
        harnesses: ['agy', 'opencode', 'claude', 'agents'],
        homeDir: home,
        skills: dailySweSkills,
      });
      assert.equal(sweInstall.ok, true);
      for (const harness of ['agy', 'opencode', 'claude', 'agents'] as const) {
        const dir = resolveHarnessSkillsDir(harness, home);
        for (const skill of dailySweSkills) {
          const skillPath = path.join(dir, skill, 'SKILL.md');
          assert.equal(fs.existsSync(skillPath), true, `Missing ${skill} for ${harness}`);
          const parsed = parseSkillFrontmatter(fs.readFileSync(skillPath, 'utf8'));
          assert.equal(parsed.ok, true, `Invalid frontmatter for ${skill}`);
          assert.equal(parsed.frontmatter?.name, skill);
        }
      }
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
