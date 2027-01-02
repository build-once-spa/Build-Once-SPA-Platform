import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SubagentValidationIssue } from '#agentic/subagents/types/config';
import { SUBAGENT_HARNESS_IDS, normalizeSubagentHarnessId } from '#agentic/subagents/subagentConfig';
import {
  detectSubagentParentCycles,
  validateDelegationPolicy,
} from '../subagentConfigHelpers.ts';

describe('subagentConfigHelpers', () => {
  it('validates delegation policy and detects parent cycles', () => {
    const issues: SubagentValidationIssue[] = [];
    const policy = validateDelegationPolicy(
      { maxDepth: 1, maxParallel: 2 },
      issues,
      SUBAGENT_HARNESS_IDS,
      normalizeSubagentHarnessId,
    );
    assert.equal(policy.maxDepth, 1);
    assert.equal(issues.length, 0);

    detectSubagentParentCycles([['a', ['b']], ['b', ['a']]], issues);
    assert.equal(issues[0]?.code, 'SUBAGENT_CYCLE_DETECTED');
  });
});
