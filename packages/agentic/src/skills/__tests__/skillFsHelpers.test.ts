import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { isIgnoredSkillPath, skillDirsEqual, skillSymlinkMatches } from '../skillFsHelpers.ts';

describe('skillFsHelpers', () => {
  it('detects ignored paths, compares directories, and checks symlinks', () => {
    assert.equal(isIgnoredSkillPath('/tmp/skill/__pycache__/mod.pyc'), true);
    assert.equal(isIgnoredSkillPath('/tmp/skill/SKILL.md'), false);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-skill-fs-'));
    try {
      const a = path.join(dir, 'a');
      const b = path.join(dir, 'b');
      fs.mkdirSync(a);
      fs.mkdirSync(b);
      fs.writeFileSync(path.join(a, 'SKILL.md'), '# A\n', 'utf8');
      fs.writeFileSync(path.join(b, 'SKILL.md'), '# A\n', 'utf8');

      assert.equal(skillDirsEqual(a, b), true);
      assert.equal(skillSymlinkMatches(b, a), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
