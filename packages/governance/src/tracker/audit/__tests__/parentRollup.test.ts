import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeParentDeliveryRollup, rollupDeliveryStateToEvent } from '../parentRollup.ts';

describe('parentRollup', () => {
  it('computes aggregate parent rollup states with failure/remediation precedence', () => {
    assert.equal(computeParentDeliveryRollup([]).boardColumn, 'Backlog');

    const failed = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:verification-failed' },
    ]);
    assert.equal(failed.deliveryState, 'delivery:verification-failed');
    assert.equal(failed.issueState, 'open');

    const pendingProd = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
      { state: 'OPEN', deliveryState: 'delivery:merged-pending-prod' },
    ]);
    assert.equal(pendingProd.deliveryState, 'delivery:merged-pending-prod');

    const done = computeParentDeliveryRollup([
      { state: 'CLOSED', deliveryState: 'delivery:live-verified' },
    ]);
    assert.equal(done.deliveryState, 'delivery:live-verified');
    assert.equal(done.issueState, 'closed');

    assert.equal(rollupDeliveryStateToEvent('delivery:live-verified'), 'live-verified');
    assert.equal(rollupDeliveryStateToEvent('delivery:remediating'), 'fix-pr-opened');
  });
});
