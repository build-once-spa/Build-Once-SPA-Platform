import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readGitBaselineManifest } from '../baselineManifest.ts';

describe('baselineManifest', () => {
  it('returns null when git ref or file does not exist', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'base-manifest-'));
    try {
      assert.equal(readGitBaselineManifest(tmp, 'origin/main', 'packages/a/package.json'), null);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
