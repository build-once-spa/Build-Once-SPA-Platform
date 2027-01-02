import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import type { IssueTrackerAdapter } from '#tracker/types/tracker.ts';
import { syncParentIssue } from '../syncParentIssue.ts';

describe('syncParentIssue', () => {
  it('closes parent Epic when all sub-issues are complete and skips mutation in dryRun', async () => {
    const stateUpdates: string[] = [];
    const adapter: IssueTrackerAdapter = {
      getPullRequest: async () => { throw new Error('unused'); },
      getIssueHierarchy: async () => ({
        issue: {
          ref: {
            owner: 'a',
            repo: 'b',
            number: 2,
          },
          title: 'Child',
          state: 'CLOSED',
          url: 'u2',
          labels: ['delivery:live-verified'],
        },
        parent: {
          ref: { owner: 'a', repo: 'b', number: 1 },
          title: 'Epic',
          state: 'OPEN',
          url: 'u1',
          labels: [],
          subIssues: [
            {
              ref: {
                owner: 'a',
                repo: 'b',
                number: 2,
              },
              title: 'Child',
              state: 'CLOSED',
              url: 'u2',
              labels: ['delivery:live-verified'],
            },
          ],
        },
      }),
      updateIssueState: async (_ref, state) => { stateUpdates.push(state); },
      upsertMarkedComment: async () => { },
      listRecentMergedPrs: async () => [],
      listOpenIssues: async () => [],
    };

    const dry = await syncParentIssue(adapter, {
      owner: 'a',
      repo: 'b',
      number: 2,
    }, DEFAULT_TICKET_SYNC_POLICY, true);
    assert.equal(dry.closedParent, false);
    assert.equal(stateUpdates.length, 0);

    const live = await syncParentIssue(adapter, {
      owner: 'a',
      repo: 'b',
      number: 2,
    }, DEFAULT_TICKET_SYNC_POLICY, false);
    assert.equal(live.closedParent, true);
    assert.deepEqual(stateUpdates, ['closed']);
  });
});
