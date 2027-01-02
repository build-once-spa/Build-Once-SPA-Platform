import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isAgenticKillSwitchActive,
  openAutoRevertPullRequest,
  resolveLastLiveVerifiedSha,
} from '../rollbackOrchestrator.ts';

describe('deploy-cli providers rollbackOrchestrator', () => {
  it('halts under AGENTIC_KILL_SWITCH and resolves verified SHA + opens unmerged revert PR', async () => {
    assert.equal(isAgenticKillSwitchActive({ AGENTIC_KILL_SWITCH: '1' }), true);
    const halted = await openAutoRevertPullRequest({
      repo: 'org/repo',
      failedSha: 'deadbeef',
      env: { AGENTIC_KILL_SWITCH: 'true' },
    });
    assert.equal(halted.ok, false);
    assert.equal(halted.haltedByKillSwitch, true);

    const sha = await resolveLastLiveVerifiedSha({
      repo: 'org/repo',
      failedSha: 'bad1234',
      fetchImpl: async (url) => {
        if (url.includes('/comments')) {
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify([{ body: 'Live verified commit `cafe5678`' }]),
          };
        }
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify([{ number: 9, body: '' }]),
        };
      },
    });
    assert.equal(sha?.sha, 'cafe5678');
    assert.equal(sha?.issueNumber, 9);
  });
});
