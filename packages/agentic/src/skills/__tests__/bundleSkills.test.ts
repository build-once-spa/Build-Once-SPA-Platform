import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  listBundledSkills,
  loadBundledSkillsManifest,
  resolveBundledSkillsDir,
} from '../bundleSkills.ts';

describe('agentic skills bundleSkills', () => {
  it('resolves bundled skills directory and loads valid manifest entries', () => {
    const dir = resolveBundledSkillsDir();
    assert.equal(existsSync(dir), true);
    const manifest = loadBundledSkillsManifest(dir);
    assert.ok(manifest.skills.length > 0);
    assert.deepEqual(listBundledSkills(dir), manifest.skills);
  });
});
