import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleWorkItemDelivery, validateDeliveryFlags } from '../deliveryWorkItemHandler.ts';

describe('deliveryWorkItemHandler', () => {
  it('validates event, repo, tier, stage, and floor flags', () => {
    const badEvent = validateDeliveryFlags({
      command: 'ticket-delivery',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badEvent.ok, false);

    const badTier = validateDeliveryFlags({
      command: 'ticket-delivery',
      flags: { event: 'live-verified', tier: 'invalid' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badTier.ok, false);

    const ok = validateDeliveryFlags({
      command: 'ticket-delivery',
      flags: {
        event: 'live-verified',
        repo: 'acme/web',
        tier: 'qa',
        stage: 'post-prod',
        floor: 'qa',
      },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.value.verificationTier, 'qa');
  });

  it('rejects unparseable or missing work items cleanly', async () => {
    const missing = await handleWorkItemDelivery(
      {
        command: 'ticket-delivery',
        flags: { event: 'pr-merged' },
        cwd: '.',
        services: createGovernanceServices(),
      },
      { eventFlag: 'pr-merged', parsedRepo: null },
    );
    assert.equal(missing.statusCode, 400);
  });
});
