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

  it('auto-verifies and keeps closed issues closed on pr-merged when merge-terminal or autoVerifyOnMerge is set', () => {
    const closedMerged = computeDeliveryTransition({
      currentState: 'delivery:in-progress',
      event: 'pr-merged',
      issueWasClosed: true,
      autoVerifyOnMerge: true,
      commitSha: 'abc123',
    });
    assert.equal(closedMerged.nextState, 'delivery:live-verified');
    assert.equal(closedMerged.reopenIssue, false);
    assert.equal(closedMerged.closeIssue, false);
    assert.match(closedMerged.commentBody ?? '', /Merge-Terminal Delivery Verified/);

    const openMerged = computeDeliveryTransition({
      currentState: 'delivery:in-progress',
      event: 'pr-merged',
      issueWasClosed: false,
      deliveryMode: 'merge-terminal',
    });
    assert.equal(openMerged.nextState, 'delivery:live-verified');
    assert.equal(openMerged.reopenIssue, false);
    assert.equal(openMerged.closeIssue, true);
  });

  it('splits pre-merge states into delivery:pr-checks-running and delivery:ready-for-review with strict mutual exclusion', () => {
    const syncPlan = computeDeliveryTransition({ currentState: 'delivery:ready-for-review', event: 'pr-sync' });
    assert.equal(syncPlan.nextState, 'delivery:pr-checks-running');
    assert.ok(syncPlan.labelsToRemove.includes('delivery:ready-for-review'));
    assert.ok(syncPlan.labelsToRemove.includes('delivery:in-progress'));
    assert.equal(syncPlan.labelsToRemove.includes('delivery:pr-checks-running'), false);

    const checksRunningPlan = computeDeliveryTransition({ event: 'pr-checks-running' });
    assert.equal(checksRunningPlan.nextState, 'delivery:pr-checks-running');

    const readyPlan = computeDeliveryTransition({ currentState: 'delivery:pr-checks-running', event: 'ready-for-review' });
    assert.equal(readyPlan.nextState, 'delivery:ready-for-review');
    assert.ok(readyPlan.labelsToRemove.includes('delivery:pr-checks-running'));
    assert.equal(readyPlan.labelsToRemove.includes('delivery:ready-for-review'), false);
    assert.equal(readyPlan.closeIssue, false);
  });
});
