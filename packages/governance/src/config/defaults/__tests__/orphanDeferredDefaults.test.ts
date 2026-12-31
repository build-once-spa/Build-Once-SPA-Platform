import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ORPHAN_DEFERRED_DEFAULTS,
  ORPHAN_DEFERRED_MODE,
  ORPHAN_DEFERRED_RULE_ID,
  isOrphanDeferredMode,
} from '../orphanDeferredDefaults.ts';
import {
  ORPHAN_DEFERRED_AST_RULE_KEY,
  ORPHAN_DEFERRED_GENERIC_PARENTS,
} from '../orphanDeferredRuleDefaults.ts';

describe('orphanDeferredDefaults', () => {
  it('freezes closed-world mode/defaults and validates OrphanDeferredMode at runtime', () => {
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_MODE), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS.deferredDirNames), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS.deferredSubpathPrefixes), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_GENERIC_PARENTS), true);
    assert.deepEqual(ORPHAN_DEFERRED_GENERIC_PARENTS, ['', 'src', 'lib', 'app']);
    assert.equal(ORPHAN_DEFERRED_RULE_ID, 'ORPHAN_DEFERRED_MODULE');
    assert.equal(ORPHAN_DEFERRED_AST_RULE_KEY, 'orphan-deferred-module');
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.OFF), true);
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.WARN), true);
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.ERROR), true);
    assert.equal(isOrphanDeferredMode('enforce'), false);
    assert.equal(isOrphanDeferredMode(undefined), false);
    assert.equal(isOrphanDeferredMode(123), false);
  });
});
