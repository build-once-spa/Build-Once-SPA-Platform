import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatDeliveryParityMarkdown } from '../deliveryParityFormat.ts';

describe('formatDeliveryParityMarkdown', () => {
  it('formats clean and drifted delivery parity markdown summaries', () => {
    const md = formatDeliveryParityMarkdown({
      ok: false,
      dryRun: true,
      boardsScanned: 1,
      itemsScanned: 3,
      issuesScanned: 3,
      changesDetected: 1,
      changesApplied: 0,
      labelsAdded: 0,
      labelsRemoved: 0,
      issuesClosed: 0,
      issuesReopened: 0,
      boardItemsUpdated: 0,
      drift: [{
        kind: 'board-status',
        repo: 'acme/web',
        issueNumber: 4,
        projectId: 'PVT_1',
        expected: 'Live Verified',
        actual: 'In Progress',
      }],
    });

    assert.match(md, /Delivery Parity Reconcile \(dry-run\)/);
    assert.match(md, /\[board-status\]/);
    assert.match(md, /acme\/web#4/);
  });
});
