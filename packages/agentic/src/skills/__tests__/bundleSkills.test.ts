import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { join } from 'node:path';
import {
  listBundledSkills,
  loadBundledSkillsManifest,
  resolveBundledSkillsDir,
} from '../bundleSkills.ts';

const EXPECTED_SKILLS = [
  'attribution-aware-review',
  'backlog-management',
  'benchmark-calibration',
  'codebase-archaeology',
  'collaboration-uplift',
  'component-library-publishing',
  'crdt-realtime-collaboration',
  'design-doc-authoring',
  'device-test-matrix',
  'framework-fidelity-review',
  'incident-triage-and-postmortem',
  'ingestion-pipeline-ops',
  'modular-web-components',
  'multilang-quality-review',
  'pr-review-assist',
  'serverless-service-hardening',
  'smart-tv-ux-and-focus',
  'study-guide-rigor',
] as const;

describe('agentic skills bundleSkills', () => {
  it('resolves bundled skills directory and loads all 18 alphabetically sorted manifest entries cleanly', () => {
    const dir = resolveBundledSkillsDir();
    assert.equal(existsSync(dir), true);

    const manifest = loadBundledSkillsManifest(dir);
    assert.equal(manifest.schemaVersion, '1.0');
    assert.deepEqual(listBundledSkills(dir), manifest.skills);
    assert.deepEqual(
      manifest.skills.map((s) => s.name),
      [...EXPECTED_SKILLS],
    );

    for (const skill of manifest.skills) {
      const entryPath = join(dir, skill.entry);
      assert.equal(existsSync(entryPath), true, `Missing skill entry ${skill.entry}`);
      const content = readFileSync(entryPath, 'utf8');
      assert.match(content, new RegExp(`^---[\\s\\S]*?name:\\s*${skill.name}\\b`), `Missing YAML frontmatter name for ${skill.name}`);
      assert.match(content, /^---[\s\S]*?description:/, `Missing YAML frontmatter description for ${skill.name}`);
      assert.doesNotMatch(content, /\/Users\/|\/home\/|Brads Playground|bradley|awodu|~\/\.gemini/i);
    }
  });
});
