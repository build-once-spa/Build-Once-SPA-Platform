import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleSyncParentIssue } from '../parentSyncController.ts';

describe('parentSyncController', () => {
  it('validates required flags and delegates single-issue parent sync with injected adapter', async () => {
    const missing = await handleSyncParentIssue({
      command: 'sync-parent-issue',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missing.statusCode, 400);

    const okRes = await handleSyncParentIssue({
      command: 'sync-parent-issue',
      flags: { repo: 'acme/web', issue: '10', 'dry-run': true },
      cwd: '.',
      services: createGovernanceServices({
        syncParentIssue: async () => ({
          ok: true,
          hasParent: true,
          parentRef: 'acme/web#1',
          closedCount: 1,
          totalCount: 1,
          closedParent: false,
          updatedComment: false,
          summary: 'Parent #1 checked',
        }),
      }),
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.body.message, 'Parent #1 checked');
  });
});
