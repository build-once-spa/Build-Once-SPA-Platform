import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { renderPrePushHook } from '../prePushHook.ts';
import { planRepoScaffolds, syncRepoScaffolds } from '../repoSync.ts';

describe('prePushHook scaffold', () => {
  it('renders a 3-line hook delegating to build-once-gov gate pre-push', () => {
    const hook = renderPrePushHook();
    const lines = hook.trimEnd().split('\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[2], 'npx --no -- build-once-gov gate pre-push "$@"');
  });

  it('emits .githooks/pre-push via repoSync when enabled', () => {
    const config: ResolvedGovernanceConfig = {
      ...DEFAULT_GOVERNANCE_CONFIG,
      repoScaffolds: { prePushHook: { enabled: true } },
    };
    assert.equal(planRepoScaffolds(config).length, 1);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-prepush-hook-'));
    try {
      const synced = syncRepoScaffolds(dir, config);
      assert.deepEqual(synced.written, ['.githooks/pre-push']);
      assert.equal(fs.readFileSync(path.join(dir, '.githooks/pre-push'), 'utf8'), renderPrePushHook());
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
