import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluatePreToolUse } from '../engine.ts';

const VALID_CHECKPOINT = '**Running:** Verify gate\n**Why:** Enforce policy\n**Next:** Proceed safely';

describe('evaluatePreToolUse pipeline', () => {
  it('allows safe shell commands with valid checkpoint markers', () => {
    const res = evaluatePreToolUse({
      harnessId: 'agy',
      assistantText: VALID_CHECKPOINT,
      event: { kind: 'shell', toolName: 'run_command', command: 'npm test' },
    });
    assert.equal(res.decision, 'allow');
    assert.equal(res.ok, true);
    assert.equal(res.code, 'ALLOWED');
    assert.deepEqual(res.warnings, []);
  });

  it('short-circuits on first deny and preserves warnings before allow', () => {
    const denied = evaluatePreToolUse({
      assistantText: 'Silent',
      event: { kind: 'shell', toolName: 'run_command', command: 'git commit --no-verify' },
    });
    assert.equal(denied.decision, 'deny');
    assert.equal(denied.code, 'NO_VERIFY_FORBIDDEN');
    assert.equal(denied.ruleId, 'prepush-and-pr-gate');

    const warned = evaluatePreToolUse({
      assistantText: VALID_CHECKPOINT,
      event: { kind: 'shell', toolName: 'run_command', command: 'gh pr create --title test' },
    });
    assert.equal(warned.decision, 'allow');
    assert.equal(warned.warnings.length, 1);
    assert.match(warned.warnings[0] ?? '', /UNVALIDATED_PR_CREATE/);
  });
});
