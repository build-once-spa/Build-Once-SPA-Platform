import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleReconcileTicketStatus } from '../deliveryParityController.ts';

describe('deliveryParityController', () => {
  it('blocks on kill switch and rejects missing project IDs', async () => {
    const blocked = await handleReconcileTicketStatus({
      command: 'reconcile-ticket-status',
      flags: {},
      cwd: '.',
      services: createGovernanceServices({ resolveEnv: (k) => (k === 'AGENTIC_KILL_SWITCH' ? '1' : undefined) }),
    });
    assert.equal(blocked.statusCode, 409);

    const missing = await handleReconcileTicketStatus({
      command: 'reconcile-ticket-status',
      flags: {},
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: async () => ({
          config: DEFAULT_GOVERNANCE_CONFIG,
          sourcePath: null,
          sourceKind: 'default',
        }),
        resolveEnv: () => undefined,
      }),
    });
    assert.equal(missing.statusCode, 400);
  });
});
