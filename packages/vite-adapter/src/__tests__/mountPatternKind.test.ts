import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MOUNT_PATTERN_KIND, isMountPatternKind } from '../mountPatternKind.ts';

describe('vite-adapter mountPatternKind', () => {
  it('validates mount pattern kinds with a frozen enum', () => {
    assert.equal(Object.isFrozen(MOUNT_PATTERN_KIND), true);
    assert.equal(isMountPatternKind('prefix'), true);
    assert.equal(isMountPatternKind('regex'), true);
    assert.equal(isMountPatternKind('glob'), false);
    assert.equal(isMountPatternKind(null), false);
  });
});
