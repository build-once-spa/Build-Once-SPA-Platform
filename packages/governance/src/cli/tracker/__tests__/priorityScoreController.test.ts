import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleReconcilePriorityScore } from '../priorityScoreController.ts';

describe('priorityScoreController', () => {
  const defaultCfg = async () => ({
    config: DEFAULT_GOVERNANCE_CONFIG,
    sourcePath: null,
    sourceKind: 'default' as const,
  });

  it('blocks on kill switch, requires project IDs, and returns early when priorityScore mode is off', async () => {
    const halted = await handleReconcilePriorityScore({
      command: 'reconcile-priority-score',
      flags: {},
      cwd: '.',
      services: createGovernanceServices({ resolveEnv: (k) => (k === 'AGENTIC_KILL_SWITCH' ? 'true' : undefined) }),
    });
    assert.equal(halted.statusCode, 409);

    const missingIds = await handleReconcilePriorityScore({
      command: 'reconcile-priority-score',
      flags: {},
      cwd: '.',
      services: createGovernanceServices({ loadGovernanceConfig: defaultCfg, resolveEnv: () => undefined }),
    });
    assert.equal(missingIds.statusCode, 400);

    const offMode = await handleReconcilePriorityScore({
      command: 'reconcile-priority-score',
      flags: { 'project-ids': 'PVT_1' },
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: async () => ({
          config: { ...DEFAULT_GOVERNANCE_CONFIG, ticketSync: { ...DEFAULT_GOVERNANCE_CONFIG.ticketSync, priorityScore: { mode: 'off' } } },
          sourcePath: null,
          sourceKind: 'default',
        }),
      }),
    });
    assert.equal(offMode.ok, true);
    assert.match(offMode.body.message, /disabled \(mode=off\)/);
  });
});
