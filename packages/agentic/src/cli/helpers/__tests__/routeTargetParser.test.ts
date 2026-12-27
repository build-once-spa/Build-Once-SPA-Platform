import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseStringList, parseTargetSpec } from '../routeTargetParser.ts';

describe('agentic cli helpers routeTargetParser', () => {
  it('filters string arrays and validates AgentTargetSpec fields', () => {
    assert.deepEqual(parseStringList(['a', 1, 'b']), ['a', 'b']);
    assert.equal(parseTargetSpec({ id: 'incomplete' }), null);

    const parsed = parseTargetSpec({
      id: 'local',
      label: 'Local',
      costClass: 'C0_LOCAL_FREE',
      freedomTier: 'F3_SOVEREIGN_LOCAL',
      freedomScore: 0.9,
      quotaPoolId: 'local',
      supportedRoles: ['executor', 'invalid'],
      safeDataClasses: ['restricted-local'],
      adOrTrainingFunded: false,
      offlineCapable: true,
      maxContextBytes: 65536,
      capabilityScore: 0.8,
      marginalUsdPerMtok: 0,
      cliHint: 'aider',
      blockedRegions: ['CN'],
    });
    assert.equal(parsed?.id, 'local');
    assert.deepEqual(parsed?.supportedRoles, ['executor']);
    assert.deepEqual(parsed?.blockedRegions, ['CN']);
  });
});
