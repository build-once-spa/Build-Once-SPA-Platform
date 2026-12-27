import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANONICAL_TASK_CLASSES,
  DEFAULT_CONTEXT_PROFILES,
  isAgenticTaskClass,
} from '../constants.ts';

describe('agentic profiles constants', () => {
  it('defines all six canonical task classes and matching profile specs', () => {
    assert.equal(CANONICAL_TASK_CLASSES.length, 6);
    for (const cls of CANONICAL_TASK_CLASSES) {
      assert.equal(isAgenticTaskClass(cls), true);
      assert.equal(DEFAULT_CONTEXT_PROFILES[cls].taskClass, cls);
    }
    assert.equal(isAgenticTaskClass('unknown-class'), false);
  });
});
