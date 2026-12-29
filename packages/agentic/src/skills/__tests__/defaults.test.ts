import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_SKILL_PACK, readSkillsRuntimeEnv } from '../defaults.ts';

describe('skills/defaults (#481)', () => {
  it('exposes DEFAULT_SKILL_PACK and reads runtime environment', () => {
    assert.deepEqual(DEFAULT_SKILL_PACK.map((p) => p.packageName), ['@build-once-spa/governance', '@build-once-spa/npm-publisher', '@build-once-spa/docs-tooling']);
    assert.equal(typeof readSkillsRuntimeEnv(), 'object');
  });
});
