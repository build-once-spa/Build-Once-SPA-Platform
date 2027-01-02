import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkSkillDomainAffinity } from '../skillDomainAffinityCheck.ts';

describe('checkSkillDomainAffinity', () => {
  it('requires skill directories to live in domain-owning packages or declare explicit agentskills mapping', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skill-affinity-'));
    try {
      fs.mkdirSync(path.join(dir, 'skills/stray'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'skills/stray/SKILL.md'), '---\nname: stray\n---\n');
      const ownedPkg = path.join(dir, 'packages/docs');
      fs.mkdirSync(path.join(ownedPkg, 'skills/pdf'), { recursive: true });
      fs.writeFileSync(path.join(ownedPkg, 'skills/pdf/SKILL.md'), '---\nname: pdf\n---\n');
      fs.writeFileSync(path.join(ownedPkg, 'package.json'), JSON.stringify({ name: '@acme/docs', agentskills: { skills: [{ name: 'pdf', path: './skills/pdf' }] } }));
      const unmappedPkg = path.join(dir, 'packages/other');
      fs.mkdirSync(path.join(unmappedPkg, 'skills/unowned'), { recursive: true });
      fs.writeFileSync(path.join(unmappedPkg, 'skills/unowned/SKILL.md'), '---\nname: unowned\n---\n');
      fs.writeFileSync(path.join(unmappedPkg, 'package.json'), JSON.stringify({ name: '@acme/other' }));

      assert.equal(checkSkillDomainAffinity(dir, { ...DEFAULT_PLACEMENT_CONFIG, mode: 'enforce' }).violations.length, 0);
      const res = checkSkillDomainAffinity(dir, {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'enforce',
        skillDomainAffinity: true,
      });
      assert.deepEqual(res.violations.map((v) => v.split(':')[0]), ['packages/other/skills/unowned/SKILL.md', 'skills/stray/SKILL.md']);
      assert.equal(checkSkillDomainAffinity(dir, {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'warn',
        skillDomainAffinity: true,
      }).warnings.length, 2);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  it('passes with zero violations across workspace co-located skills and valid manifest.json catalogs', () => {
    const repoRoot = fileURLToPath(new URL('../../../../../..', import.meta.url));
    const res = checkSkillDomainAffinity(repoRoot, {
      ...DEFAULT_PLACEMENT_CONFIG,
      mode: 'enforce',
      skillDomainAffinity: true,
    });
    assert.deepEqual(res.violations, []);
    assert.deepEqual(res.warnings, []);

    for (const [pkgDir, expectedSkills] of [
      ['packages/docs-tooling', ['markdown-to-pdf-docs', 'oss-docs-and-demos']],
      ['packages/governance', ['rfc-001-audit', 'strict-ts-migration']],
      ['packages/npm-publisher', ['npm-package-publish']],
    ] as const) {
      const parsed: unknown = JSON.parse(fs.readFileSync(path.join(repoRoot, pkgDir, 'skills/manifest.json'), 'utf8'));
      assert.ok(typeof parsed === 'object' && parsed !== null);
      assert.equal(Reflect.get(parsed, 'schemaVersion'), '1.0');
      const rawSkills = Reflect.get(parsed, 'skills');
      assert.ok(Array.isArray(rawSkills));
      assert.deepEqual(rawSkills.map((s: unknown) => typeof s === 'object' && s !== null ? Reflect.get(s, 'name') : undefined), [...expectedSkills]);
      for (const s of rawSkills) {
        const entry = typeof s === 'object' && s !== null ? Reflect.get(s, 'entry') : undefined;
        assert.equal(typeof entry === 'string' && fs.existsSync(path.join(repoRoot, pkgDir, 'skills', entry)), true);
      }
    }
    assert.equal(fs.existsSync(path.join(repoRoot, 'packages/governance/skills/rfc-001-audit/scripts/audit_rfc.py')), true);
  });
});
