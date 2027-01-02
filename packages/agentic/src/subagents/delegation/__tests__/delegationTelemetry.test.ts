import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDelegationDenyResult, recordDelegationTelemetry } from '../delegationTelemetry.ts';

describe('delegationTelemetry', () => {
  it('skips telemetry when disabled and builds fail-closed deny results', () => {
    const ctx = {
      input: { subagentId: 'research', objective: 'audit' },
      options: { subagents: [], recordTelemetry: false },
      rootDir: '/tmp',
      env: {},
      parentSessionId: 'parent-1',
      modelId: 'default',
      costClass: 'C0' as const,
      dryRun: true,
    };

    assert.deepEqual(recordDelegationTelemetry(ctx, { killSwitch: 'pass' }, 0, 0), {});
    const denied = buildDelegationDenyResult(ctx, 'KILL_SWITCH_ACTIVE', 'blocked', { killSwitch: 'fail' });
    assert.equal(denied.ok, false);
    assert.equal(denied.code, 'KILL_SWITCH_ACTIVE');
  });
});
