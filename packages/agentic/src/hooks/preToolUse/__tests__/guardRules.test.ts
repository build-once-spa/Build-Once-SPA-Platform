import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkpointGateRule, protectedPathRule } from '../guardRules.ts';

const VALID_CHECKPOINT = '**Running:** Check guard\n**Why:** Enforce safety\n**Next:** Continue';

describe('preToolUse guardRules', () => {
  it('enforces checkpointGateRule via evaluateCheckpointGate', () => {
    const denied = checkpointGateRule.evaluate({
      assistantText: 'Silent tool call',
      event: { kind: 'subagent_spawn', toolName: 'invoke_subagent', targetAgent: 'research' },
    });
    assert.equal(denied?.decision, 'deny');
    assert.equal(denied?.code, 'MISSING_CHECKPOINT_MARKERS');

    const allowed = checkpointGateRule.evaluate({
      assistantText: VALID_CHECKPOINT,
      event: { kind: 'subagent_spawn', toolName: 'invoke_subagent', targetAgent: 'research' },
    });
    assert.equal(allowed, null);
  });

  it('enforces protectedPathRule on file_write events', () => {
    const denied = protectedPathRule.evaluate({
      event: {
        kind: 'file_write',
        toolName: 'write_file',
        targetPath: '/Users/dev/.gemini/antigravity-cli/settings.json',
      },
    });
    assert.equal(denied?.decision, 'deny');
    assert.equal(denied?.code, 'PROTECTED_PATH_FORBIDDEN');

    const allowed = protectedPathRule.evaluate({
      event: { kind: 'file_write', toolName: 'write_file', targetPath: '/tmp/safe.txt' },
    });
    assert.equal(allowed, null);
  });
});
