import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleBoardUpsert } from '../boardUpsertController.ts';

describe('cli/tracker/boardUpsertController', () => {
  it('validates flags, respects kill switch, and delegates to upsertIssuesToProjectBoards', async () => {
    const blocked = await handleBoardUpsert({
      command: 'board-upsert',
      flags: {},
      cwd: process.cwd(),
      services: createGovernanceServices({ resolveEnv: (k) => (k === 'AGENTIC_KILL_SWITCH' ? '1' : undefined) }),
    });
    assert.equal(blocked.statusCode, 409);

    const badStates = await handleBoardUpsert({
      command: 'board-upsert',
      flags: { 'project-ids': 'PVT_1', states: 'INVALID' },
      cwd: process.cwd(),
      services: createGovernanceServices({ resolveEnv: () => undefined }),
    });
    assert.equal(badStates.statusCode, 400);

    const ok = await handleBoardUpsert({
      command: 'board-upsert',
      flags: {
        'project-ids': 'PVT_1',
        owners: 'openwebclient',
        'dry-run': true,
        format: 'markdown',
      },
      cwd: process.cwd(),
      services: createGovernanceServices({
        resolveEnv: () => undefined,
        upsertIssuesToProjectBoards: async (opts) => ({
          ok: true,
          dryRun: Boolean(opts.dryRun),
          discoveredRepos: 2,
          scannedIssues: 5,
          alreadyOnBoard: 3,
          upserted: 2,
          skipped: 0,
          repos: ['openwebclient/openwebclient', 'openwebclient/best-media-software-system-ever'],
          items: [],
          errors: [],
        }),
      }),
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.statusCode, 200);
    assert.match(ok.rawText ?? '', /Upserted:\*\* 2/);
  });
});
