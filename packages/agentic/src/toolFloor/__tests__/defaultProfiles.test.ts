import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_TOOL_FLOOR_PROFILES } from '../defaultProfiles.ts';

describe('agentic toolFloor defaultProfiles', () => {
  it('enforces Zone 1 approval and least-privilege capabilities across all 6 task classes', () => {
    for (const [taskClass, profile] of Object.entries(DEFAULT_TOOL_FLOOR_PROFILES)) {
      assert.equal(profile.taskClass, taskClass);
      assert.equal(profile.zone1HumanApprovalRequired, true);
      assert.ok(profile.deniedCapabilities.includes('zone-1-canonical-mutation'));
    }
    assert.ok(DEFAULT_TOOL_FLOOR_PROFILES['read-only-audit'].deniedCapabilities.includes('source-write'));
  });
});
