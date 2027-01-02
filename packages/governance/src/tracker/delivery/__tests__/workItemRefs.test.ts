import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TaskTrackerAdapter } from '#tracker/types/taskTracker.ts';
import { applyWorkItemDeliveryTransitions, syncParentWorkItem } from '../workItemRefs.ts';

describe('workItemRefs', () => {
  it('applies batch work item transitions and syncs board fields when capability-enabled', async () => {
    let boardSyncs = 0;
    let closedCalled = false;
    const ref = {
      provider: 'github' as const,
      owner: 'a',
      repo: 'b',
      number: 5,
    };
    const parentRef = {
      provider: 'github' as const,
      owner: 'a',
      repo: 'b',
      number: 1,
    };

    const adapter: TaskTrackerAdapter = {
      provider: 'github',
      capabilities: { hierarchy: true, boardSync: true, idempotentComments: true },
      getWorkItemHierarchy: async () => ({
        item: {
          ref,
          title: 'Sub',
          state: 'CLOSED',
          labels: ['delivery:live-verified'],
          deliveryState: 'delivery:live-verified',
          url: 'u5',
        },
        parent: {
          ref: parentRef, title: 'Epic', state: 'OPEN', labels: [], url: 'u1',
          children: [{
            ref,
            title: 'Sub',
            state: 'CLOSED',
            labels: ['delivery:live-verified'],
            deliveryState: 'delivery:live-verified',
            url: 'u5',
          }],
        },
      }),
      transitionDeliveryState: async (targetRef, event) => {
        if (targetRef.provider === 'github' && targetRef.number === 1 && event === 'live-verified') closedCalled = true;
        return {
          ref: targetRef,
          mutated: true,
          syncedBoards: 0,
          plan: {
            nextState: 'delivery:live-verified',
            labelToAdd: 'delivery:live-verified',
            labelsToRemove: [],
            reopenIssue: false,
            closeIssue: true,
          },
        };
      },
      upsertIdempotentComment: async () => { },
      syncBoardFields: async () => {
        boardSyncs += 1;
        return 1;
      },
      listDriftCandidates: async () => ({ scope: 'a/b', sinceIso: '', openItems: [] }),
    };

    const batch = await applyWorkItemDeliveryTransitions(adapter, [ref], 'live-verified');
    assert.equal(batch.results[0]?.syncedBoards, 1);

    const parentSync = await syncParentWorkItem(adapter, ref);
    assert.equal(parentSync.closedParent, true);
    assert.equal(closedCalled, true);
    assert.ok(boardSyncs >= 2);
  });
});
