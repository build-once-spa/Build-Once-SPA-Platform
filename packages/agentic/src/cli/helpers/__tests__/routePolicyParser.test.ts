import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseRoutingPolicy } from '../routePolicyParser.ts';

describe('agentic cli helpers routePolicyParser', () => {
  it('parses raw routing policy objects and overrides safely', () => {
    assert.equal(parseRoutingPolicy(null), undefined);

    const policy = parseRoutingPolicy({
      defaultMinFreedom: 'F1_MANAGED_COMMERCIAL',
      failoverThresholdPct: 15,
      overrides: [
        {
          match: { repo: 'org/repo', pathGlobs: ['src/**'], roleTier: 'executor' },
          minFreedom: 0.7,
          preferredTargetIds: ['a'],
        },
      ],
    });
    assert.equal(policy?.defaultMinFreedom, 'F1_MANAGED_COMMERCIAL');
    assert.equal(policy?.failoverThresholdPct, 15);
    assert.equal(policy?.overrides?.length, 1);
  });
});
