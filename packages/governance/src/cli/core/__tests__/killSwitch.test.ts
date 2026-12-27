import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkGovernanceKillSwitch } from '../killSwitch.ts';
import { createGovernanceServices } from '../router.ts';

describe('checkGovernanceKillSwitch', () => {
  it('blocks non-dry-run mutations when AGENTIC_KILL_SWITCH is truthy and allows dry-run', () => {
    const halted = checkGovernanceKillSwitch(
      {
        command: 'ticket-delivery',
        flags: {},
        cwd: '.',
        services: createGovernanceServices({ resolveEnv: (k) => (k === 'AGENTIC_KILL_SWITCH' ? 'true' : undefined) }),
      },
      'ticket-delivery',
    );
    assert.equal(halted?.statusCode, 409);

    const dry = checkGovernanceKillSwitch(
      {
        command: 'ticket-delivery',
        flags: { 'dry-run': true },
        cwd: '.',
        services: createGovernanceServices({ resolveEnv: () => '1' }),
      },
      'ticket-delivery',
    );
    assert.equal(dry, null);
  });
});
