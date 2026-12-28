import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { parseIssueNumbers, resolveDeliveryGithubContext } from '../deliveryAuthHelpers.ts';

describe('deliveryAuthHelpers', () => {
  it('parses valid positive integer issue lists and rejects non-numeric inputs', () => {
    assert.deepEqual(parseIssueNumbers(undefined), []);
    assert.deepEqual(parseIssueNumbers(['12', '34']), [12, 34]);
    assert.equal(parseIssueNumbers(['0']), null);
    assert.equal(parseIssueNumbers(['abc']), null);
  });

  it('resolves fallback token and GOV_PROJECT_IDS from CLI flags and services.resolveEnv', () => {
    const ctx = resolveDeliveryGithubContext(
      {
        command: 'ticket-delivery',
        flags: { 'api-base-url': 'https://api.example.test' },
        cwd: '.',
        services: createGovernanceServices({
          resolveEnv: (k) => (k === 'SYNC_TOKEN' ? 'tok-1' : k === 'GOV_PROJECT_IDS' ? 'PVT_1,PVT_2' : undefined),
        }),
      },
      DEFAULT_GOVERNANCE_CONFIG,
    );
    assert.equal(ctx.apiBaseUrl, 'https://api.example.test');
    assert.equal(ctx.token, 'tok-1');
    assert.deepEqual(ctx.extraProjectIds, ['PVT_1', 'PVT_2']);
  });
});
