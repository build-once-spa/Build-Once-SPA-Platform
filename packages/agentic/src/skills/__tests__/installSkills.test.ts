import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { listBundledSkills } from '../bundleSkills.ts';
import { installBundledSkills } from '../installSkills.ts';

describe('agentic skills installSkills', () => {
  it('installs bundled skills, reports upToDate, and detects drift with check mode', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skills-'));
    try {
      const firstSkill = listBundledSkills()[0]?.name;
      assert.ok(firstSkill);

      const checkBefore = installBundledSkills({
        targetDir: dir,
        skills: [firstSkill],
        check: true,
      });
      assert.equal(checkBefore.ok, false);
      assert.deepEqual(checkBefore.drifted, [firstSkill]);

      const installed = installBundledSkills({ targetDir: dir, skills: [firstSkill] });
      assert.equal(installed.ok, true);
      assert.deepEqual(installed.installed, [firstSkill]);

      const checkAfter = installBundledSkills({
        targetDir: dir,
        skills: [firstSkill],
        check: true,
      });
      assert.equal(checkAfter.ok, true);
      assert.deepEqual(checkAfter.upToDate, [firstSkill]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
