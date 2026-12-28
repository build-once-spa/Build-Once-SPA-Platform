import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from '../mergeConfig.ts';

describe('mergeGovernanceConfig', () => {
  it('returns base untouched when override is undefined and deduplicates presets/excludes', () => {
    assert.equal(mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG), DEFAULT_GOVERNANCE_CONFIG);

    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      presets: ['rfc-001', 'spa-app'],
      target: { language: 'python' },
      coverage: { excludes: ['dist/**'] },
      delivery: { verification: { floor: 'qa' } },
      ticketSync: {
        projectBoard: { projectIds: ['PVT_1'], statusMapping: { 'delivery:in-progress': 'In Progress' } },
        priorityScore: { legacyFieldNames: ['OldScore'] },
      },
    });

    assert.deepEqual(merged.presets, ['rfc-001', 'spa-app']);
    assert.equal(merged.target.runtime, 'cpython-3.12');
    assert.ok(merged.coverage.excludes.includes('dist/**'));
    assert.equal(merged.delivery.verification.preProdFloor, 'qa');
    assert.equal(merged.ticketSync.projectBoard?.statusMapping?.['delivery:in-progress'], 'In Progress');
    assert.deepEqual(merged.ticketSync.priorityScore?.legacyFieldNames, ['OldScore']);
  });
});
