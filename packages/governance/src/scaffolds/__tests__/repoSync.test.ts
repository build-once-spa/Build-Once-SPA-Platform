import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { checkRepoScaffolds, planRepoScaffolds, syncRepoScaffolds } from '../repoSync.ts';

describe('repoSync', () => {
  it('plans, detects missing/drifted scaffolds, and syncs idempotently', () => {
    const config: ResolvedGovernanceConfig = {
      ...DEFAULT_GOVERNANCE_CONFIG,
      repoScaffolds: {
        prTemplate: {},
        workflows: { verify: { verifyCommand: 'npm test' } },
      },
    };

    const planned = planRepoScaffolds(config);
    assert.equal(planned.length, 2);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-repo-sync-'));
    try {
      const before = checkRepoScaffolds(dir, config);
      assert.equal(before.ok, false);
      assert.equal(before.drift.length, 2);

      const dry = syncRepoScaffolds(dir, config, { dryRun: true });
      assert.equal(dry.written.length, 2);
      assert.equal(fs.existsSync(path.join(dir, '.github/workflows/verify.yml')), false);

      const synced = syncRepoScaffolds(dir, config);
      assert.equal(synced.written.length, 2);
      assert.equal(checkRepoScaffolds(dir, config).ok, true);

      const second = syncRepoScaffolds(dir, config);
      assert.deepEqual(second.written, []);
      assert.equal(second.unchanged.length, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
