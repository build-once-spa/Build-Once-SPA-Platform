import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DOCS_TOOLING_SKILLS_DIR, readDocsToolingSkillsManifest, resolveDocsToolingSkillPath } from '@build-once-spa/docs-tooling/skills';

describe('@build-once-spa/docs-tooling/skills', () => {
  it('loads schemaVersion 1.0 manifest and resolves agentskills-compliant SKILL.md entries', () => {
    const manifest = readDocsToolingSkillsManifest(DOCS_TOOLING_SKILLS_DIR);
    assert.equal(manifest.schemaVersion, '1.0');
    assert.deepEqual(manifest.skills.map((s) => s.name), ['markdown-to-pdf-docs', 'oss-docs-and-demos']);
    for (const skill of manifest.skills) {
      const skillPath = resolveDocsToolingSkillPath(skill.name);
      assert.equal(fs.existsSync(skillPath), true);
      assert.match(fs.readFileSync(skillPath, 'utf8'), new RegExp(`^---\\r?\\nname: ${skill.name}\\r?\\ndescription: `));
    }
    assert.throws(() => resolveDocsToolingSkillPath('missing-skill'), /Unknown docs-tooling skill/);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skills-bad-'));
    try {
      fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify({ schemaVersion: '2.0', skills: [] }));
      assert.throws(() => readDocsToolingSkillsManifest(tmp), /Invalid skills manifest/);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
