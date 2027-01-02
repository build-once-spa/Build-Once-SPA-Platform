import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckDocBudget, handleRepoCommand } from '../repoController.ts';

describe('repoController', () => {
  it('rejects invalid repo subcommands/missing config and verifies check-doc-budget', async () => {
    const badSub = await handleRepoCommand({
      command: 'repo',
      args: ['nope'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badSub.statusCode, 400);

    const noScaffolds = await handleRepoCommand({
      command: 'repo',
      args: ['check'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: async () => ({
          config: DEFAULT_GOVERNANCE_CONFIG,
          sourcePath: null,
          sourceKind: 'default',
        }),
      }),
    });
    assert.equal(noScaffolds.statusCode, 400);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-repo-ctrl-'));
    try {
      fs.writeFileSync(path.join(dir, 'README.md'), 'word '.repeat(20));
      const budgetFail = await handleCheckDocBudget({
        command: 'check-doc-budget',
        flags: { root: dir, 'max-words': '5', compact: true },
        cwd: dir,
        services: createGovernanceServices(),
      });
      assert.equal(budgetFail.statusCode, 422);
      assert.match(budgetFail.rawText ?? '', /^FAIL check-doc-budget:/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
