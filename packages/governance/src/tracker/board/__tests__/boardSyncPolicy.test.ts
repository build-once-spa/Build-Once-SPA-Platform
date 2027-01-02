import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DELIVERY_STATUS_MAPPING,
  planDeliveryParity,
  resolveBoardSyncPolicy,
} from '../boardSyncPolicy.ts';

describe('boardSyncPolicy', () => {
  it('resolves projectIds, legacy projectId, and custom status mappings', () => {
    const policy = resolveBoardSyncPolicy({
      projectId: 'PVT_OLD',
      projectIds: ['PVT_NEW'],
      statusMapping: { 'delivery:in-progress': 'Doing' },
    });
    assert.deepEqual(policy.projectIds, ['PVT_NEW', 'PVT_OLD']);
    assert.equal(policy.statusMapping['delivery:in-progress'], 'Doing');
    assert.equal(DEFAULT_DELIVERY_STATUS_MAPPING['delivery:live-verified'], 'Live Verified');
  });

  it('plans ambiguous multiple-label, closedByMergedPr, open/closed drift, and backlog states', () => {
    const policy = resolveBoardSyncPolicy();
    assert.equal(planDeliveryParity({ state: 'open', labels: ['delivery:in-progress', 'delivery:remediating'] }, policy).ambiguous, true);

    const closedByPr = planDeliveryParity({
      state: 'closed',
      labels: ['delivery:in-progress'],
      closedByMergedPr: true,
    }, policy);
    assert.equal(closedByPr.canonicalState, 'delivery:live-verified');
    assert.equal(closedByPr.labelToAdd, 'delivery:live-verified');

    const reopenDrift = planDeliveryParity({ state: 'closed', labels: ['delivery:in-progress'] }, policy);
    assert.equal(reopenDrift.issueStateDrift, true);
    assert.equal(reopenDrift.targetIssueState, 'open');

    const backlog = planDeliveryParity({ state: 'open', labels: [] }, policy);
    assert.equal(backlog.targetColumn, 'Backlog');
  });
});
