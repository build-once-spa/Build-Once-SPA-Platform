import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkSubagents, syncSubagents } from '../syncEngine.ts';

describe('subagents/syncEngine (#138)', () => {
  it('detects missing, writes adapters, and detects drifted adapter files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-subagents-'));
    try {
      const subagents = {
        verifier: { description: 'Runs verification checks', taskClass: 'code-and-unit-test' as const },
      };

      const before = checkSubagents({ rootDir: tmp, subagents });
      assert.equal(before.ok, false);
      assert.equal(before.targets.every((t) => t.status === 'missing'), true);

      const synced = syncSubagents({ rootDir: tmp, subagents });
      assert.equal(synced.ok, true);
      assert.equal(synced.targets.every((t) => t.status === 'written'), true);

      const clean = checkSubagents({ rootDir: tmp, subagents });
      assert.equal(clean.ok, true);
      assert.equal(clean.targets.every((t) => t.status === 'up-to-date'), true);

      fs.writeFileSync(path.join(tmp, '.codex/agents/verifier.toml'), 'name = "drifted"\n', 'utf8');
      const drifted = checkSubagents({ rootDir: tmp, subagents });
      assert.equal(drifted.ok, false);
      assert.equal(drifted.targets.find((t) => t.harness === 'codex')?.status, 'drifted');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
