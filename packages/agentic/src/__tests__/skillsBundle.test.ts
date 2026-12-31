import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AGENTIC_SKILLS_DIR, listBundledSkills, loadBundledSkillsManifest } from '../skills/bundleSkills.ts';
import { installBundledSkills } from '../skills/installSkills.ts';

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
];

test('bundles all 18 sanitized universal skills cleanly with alphabetical manifest parity', () => {
  const manifest = loadBundledSkillsManifest(AGENTIC_SKILLS_DIR);
  const skills = listBundledSkills(AGENTIC_SKILLS_DIR);

  assert.equal(manifest.schemaVersion, '1.0');
  assert.deepEqual(
    skills.map((s) => s.name),
    EXPECTED_SKILLS,
  );

  for (const skill of skills) {
    assert.ok(skill.description.length > 10, `Missing description for ${skill.name}`);
    const content = fs.readFileSync(path.join(AGENTIC_SKILLS_DIR, skill.entry), 'utf8');
    assert.doesNotMatch(content, /\/Users\/|\/home\/|Brads Playground|bradley|awodu|~\/\.gemini/i);
  }
});

test('installBundledSkills supports dry-run, idempotent apply, and drift detection', () => {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-skills-install-'));

  const dry = installBundledSkills({ targetDir: dest, dryRun: true });
  assert.equal(dry.ok, true);
  assert.deepEqual(dry.installed, EXPECTED_SKILLS);
  assert.equal(fs.existsSync(path.join(dest, 'modular-web-components', 'SKILL.md')), false);

  const checkBefore = installBundledSkills({ targetDir: dest, check: true });
  assert.equal(checkBefore.ok, false);
  assert.deepEqual(checkBefore.drifted, EXPECTED_SKILLS);

  const applied = installBundledSkills({ targetDir: dest });
  assert.equal(applied.ok, true);
  assert.deepEqual(applied.installed, EXPECTED_SKILLS);

  const checkClean = installBundledSkills({ targetDir: dest, check: true });
  assert.equal(checkClean.ok, true);
  assert.deepEqual(checkClean.upToDate, EXPECTED_SKILLS);

  fs.writeFileSync(path.join(dest, 'study-guide-rigor', 'SKILL.md'), '# drifted\n', 'utf8');
  const checkDrift = installBundledSkills({ targetDir: dest, check: true });
  assert.equal(checkDrift.ok, false);
  assert.deepEqual(checkDrift.drifted, ['study-guide-rigor']);
});
