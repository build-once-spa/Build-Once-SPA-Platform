import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createHarnessConfigRegistry } from '../adapters.ts';
import { ensureHighVerbosity } from '../ensureVerbosity.ts';

describe('harnessConfig/ensureVerbosity (#442)', () => {
  it('advises user on protected harnesses in agent mode and updates writable targets', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ev-'));
    try {
      const geminiPath = path.join(home, '.gemini', 'config', 'config.json');
      fs.mkdirSync(path.dirname(geminiPath), { recursive: true });
      fs.writeFileSync(geminiPath, '{UNREAD SENTINEL', 'utf8');

      const agentRes = ensureHighVerbosity({
        homeDir: home,
        actor: 'agent',
        harnessId: 'gemini-cli',
      });
      assert.equal(agentRes[0]?.status, 'suggest-user');
      assert.equal(fs.readFileSync(geminiPath, 'utf8'), '{UNREAD SENTINEL');

      const reg = createHarnessConfigRegistry([]);
      reg.register({
        id: 'cursor',
        displayName: 'Cursor',
        configPath: '.cursor/settings.json',
        protectedPaths: [],
        skillsDir: '.cursor/skills',
        verbosityKey: 'verbosity',
        userHint: 'Set verbosity',
      });

      const updated = ensureHighVerbosity({ homeDir: home, registry: reg });
      assert.equal(updated[0]?.status, 'updated');
      const already = ensureHighVerbosity({ homeDir: home, registry: reg });
      assert.equal(already[0]?.status, 'already-high');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
