import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createInMemoryVcsAdapter } from '#vcs/inMemoryVcsAdapter.ts';
import { verifyTreeStamp, writeVerifiedTreeStamp } from '../verifiedTreeStamp.ts';

describe('verifiedTreeStamp', () => {
  it('writes and verifies .build-once/verified-tree.json against VCS tree and pipelineHash', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-stamp-'));
    try {
      const vcs = createInMemoryVcsAdapter({ treeSha: 'tree123', headSha: 'head456', clean: true });
      writeVerifiedTreeStamp(tmp, {
        schemaVersion: '1.0',
        treeSha: 'tree123',
        headSha: 'head456',
        vcsKind: 'memory',
        pipelineHash: 'pipe789',
        verifiedAt: '2026-12-30T00:00:00.000Z',
        passedSteps: ['typecheck', 'lint'],
      });

      assert.equal(verifyTreeStamp(tmp, vcs, 'pipe789').ok, true);
      assert.equal(verifyTreeStamp(tmp, vcs, 'other-hash').ok, false);
      vcs.setState({ clean: false });
      assert.equal(verifyTreeStamp(tmp, vcs, 'pipe789').ok, false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
