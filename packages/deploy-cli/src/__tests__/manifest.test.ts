import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  createVersionManifest,
  stampVersionManifest,
  validateVersionManifest,
} from '../manifest.ts';

describe('deploy-cli manifest', () => {
  it('creates, validates, and stamps version.json manifests', async () => {
    assert.throws(() => createVersionManifest({ commitSha: 'abc', ref: 'main' }), /at least 7/);
    assert.throws(() => createVersionManifest({ commitSha: 'abcdef1', ref: ' ' }), /non-empty/);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-man-'));
    try {
      const stamped = await stampVersionManifest(dir, {
        commitSha: 'abcdef123456',
        ref: 'main',
        appName: 'portal',
      });
      assert.equal(stamped.manifest.releaseId, 'sha-abcdef12');
      const validated = validateVersionManifest(stamped.manifest);
      assert.equal(validated.appName, 'portal');
      assert.throws(() => validateVersionManifest([]), /JSON object/);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
