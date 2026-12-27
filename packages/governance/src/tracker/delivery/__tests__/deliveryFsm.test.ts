import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeDeliveryTransition,
  extractDeliveryIssueNumbers,
  resolveCurrentDeliveryState,
} from '../deliveryFsm.ts';

describe('deliveryFsm', () => {
  it('extracts sorted closing issue numbers and resolves current delivery label', () => {
    assert.deepEqual(extractDeliveryIssueNumbers('Fixes #10, closes #2, refs #10'), [2, 10]);
    assert.equal(resolveCurrentDeliveryState(['bug', 'delivery:remediating']), 'delivery:remediating');
    assert.equal(resolveCurrentDeliveryState(['bug']), undefined);
  });

  it('plans pr-opened -> remediating when failed, pr-merged, and floor-gated live-verified transitions', () => {
    const rem = computeDeliveryTransition({ currentState: 'delivery:verification-failed', event: 'pr-opened' });
    assert.equal(rem.nextState, 'delivery:remediating');

    const pending = computeDeliveryTransition({
      event: 'live-verified',
      verificationTier: 'agentic',
      verificationFloor: 'qa',
      commitSha: 'sha1',
    });
    assert.equal(pending.nextState, 'delivery:merged-pending-prod');
    assert.equal(pending.closeIssue, false);

    const verified = computeDeliveryTransition({
      event: 'live-verified',
      verificationTier: 'agentic',
      verificationFloor: 'agentic',
      commitSha: 'sha1',
    });
    assert.equal(verified.nextState, 'delivery:live-verified');
    assert.equal(verified.closeIssue, true);
  });
});
