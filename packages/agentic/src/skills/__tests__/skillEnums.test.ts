import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SKILL_EXPOSE_SCOPE, SKILL_SOURCE_KIND } from '../skillEnums.ts';

describe('skillEnums', () => {
  it('freezes SKILL_SOURCE_KIND and SKILL_EXPOSE_SCOPE closed-world values', () => {
    assert.equal(Object.isFrozen(SKILL_SOURCE_KIND), true);
    assert.equal(Object.isFrozen(SKILL_EXPOSE_SCOPE), true);
    assert.deepEqual(Object.values(SKILL_SOURCE_KIND), [
      'from',
      'workspace',
      'node_modules',
      'store',
    ]);
    assert.deepEqual(Object.values(SKILL_EXPOSE_SCOPE), ['user', 'project']);
  });
});
