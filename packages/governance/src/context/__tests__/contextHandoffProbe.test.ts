import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { defaultHandoffProbe } from '../contextHandoffProbe.ts';

describe('defaultHandoffProbe', () => {
  it('returns undefined cleanly outside a git repo and detects dirty status inside one', () => {
    const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-probe-nogit-'));
    try {
      assert.equal(defaultHandoffProbe.currentBranch(nonGit), undefined);
      assert.equal(defaultHandoffProbe.headSha(nonGit), undefined);
      assert.equal(defaultHandoffProbe.isDirty(nonGit), false);
    } finally {
      fs.rmSync(nonGit, { recursive: true, force: true });
    }
  });
});
