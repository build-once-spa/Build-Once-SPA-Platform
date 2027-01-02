import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SUBAGENT_HARNESS_ID,
  SUBAGENT_HARNESS_IDS,
  isSubagentHarnessId,
  normalizeSubagentHarnessId,
} from '../subagentEnums.ts';

describe('subagentEnums', () => {
  it('freezes SUBAGENT_HARNESS_ID and normalizes harness aliases', () => {
    assert.equal(Object.isFrozen(SUBAGENT_HARNESS_ID), true);
    assert.equal(Object.isFrozen(SUBAGENT_HARNESS_IDS), true);
    assert.equal(isSubagentHarnessId('agy'), true);
    assert.equal(isSubagentHarnessId('unknown'), false);
    assert.equal(normalizeSubagentHarnessId('antigravity'), 'agy');
    assert.equal(normalizeSubagentHarnessId('claude-code'), 'claude');
    assert.equal(normalizeSubagentHarnessId('github-copilot'), 'copilot');
    assert.equal(normalizeSubagentHarnessId('invalid'), null);
  });
});
