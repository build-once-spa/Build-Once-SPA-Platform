import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { initContext } from '../contextInit.ts';

describe('initContext', () => {
  it('scaffolds .ai files and .gitignore idempotently, honoring dryRun and force', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-init-'));
    try {
      const dry = initContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        force: false,
        dryRun: true,
      });
      assert.equal(dry[0]?.status, 'created');
      assert.equal(fs.existsSync(path.join(dir, '.ai/core.md')), false);

      const first = initContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        force: false,
        dryRun: false,
      });
      assert.equal(first[0]?.status, 'created');
      assert.equal(first[2]?.status, 'gitignore-updated');

      const second = initContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        force: false,
        dryRun: false,
      });
      assert.equal(second[0]?.status, 'skipped-exists');
      assert.equal(second[2]?.status, 'gitignore-ok');

      const forced = initContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        force: true,
        dryRun: false,
      });
      assert.equal(forced[0]?.status, 'overwritten');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
