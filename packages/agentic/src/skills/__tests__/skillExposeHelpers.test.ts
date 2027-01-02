import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveSkillExposeTargets } from '../skillExposeHelpers.ts';

describe('skillExposeHelpers', () => {
  it('resolves custom targetDir and rejects unknown harness ids', () => {
    const custom = resolveSkillExposeTargets({ targetDir: 'custom-skills', scope: 'project' }, '/home/u', '/repo');
    assert.equal(custom[0]?.harness, 'custom');
    assert.equal(custom[0]?.scope, 'project');

    assert.throws(() => resolveSkillExposeTargets({ harnesses: ['nonexistent'] }, '/home/u', '/repo'), /Unknown harness/);
  });
});
