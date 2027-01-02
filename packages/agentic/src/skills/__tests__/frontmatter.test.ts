import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateSkillCompatibility, parseSkillFrontmatter } from '../frontmatter.ts';

describe('skills/frontmatter (#481)', () => {
  it('parses frontmatter and evaluates SkillCompatibilitySpec', () => {
    const parsed = parseSkillFrontmatter('---\nname: strict-ts-migration\ndescription: >-\n  Guides converting JS\n  to strict TS.\nlicense: MIT\nallowed-tools: Read, Grep\ncompatibility:\n  minNode: 22.18.0\n  harnesses: [opencode, agents]\n  requiredBins: [node]\n  os: [darwin, linux]\n  networkRequired: false\nmetadata:\n  owner: governance\n---\n# Body\n');
    assert.equal(parsed.ok && parsed.frontmatter?.name === 'strict-ts-migration' && !parseSkillFrontmatter('# None').ok, true);
    assert.deepEqual(parsed.frontmatter?.allowedTools, ['Read', 'Grep']);
    assert.deepEqual(parsed.compatibility, {
      minNode: '22.18.0',
      harnesses: ['opencode', 'agents'],
      requiredBins: ['node'],
      os: ['darwin', 'linux'],
      networkRequired: false,
    });
    const spec = {
      minNode: '22.18.0',
      harnesses: ['opencode'],
      requiredBins: ['git'],
      requiredPackages: ['@build-once-spa/governance'],
      os: ['linux'],
      networkRequired: true,
    };
    assert.equal(evaluateSkillCompatibility(spec, {
      nodeVersion: 'v22.18.0',
      platform: 'linux',
      harnessId: 'opencode',
      offline: false,
      hasBin: (b) => b === 'git',
      hasPackage: (p) => p === '@build-once-spa/governance',
    }).compatible, true);
    assert.equal(evaluateSkillCompatibility(spec, {
      nodeVersion: 'v20.0.0',
      platform: 'win32',
      harnessId: 'codex',
      offline: true,
      hasBin: () => false,
      hasPackage: () => false,
    }).reasons.length, 6);
  });
});
