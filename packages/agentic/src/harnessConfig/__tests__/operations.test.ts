import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createHarnessConfigRegistry } from '../adapters.ts';
import { ensureHighVerbosity } from '../ensureVerbosity.ts';
import {
  loadHarnessSetting,
  mineHarnessSettings,
  setHarnessSetting,
} from '../operations.ts';

describe('harnessConfig/operations (#442)', () => {
  it('never reads or mutates protected ~/.gemini settings in agent mode even when corrupt sentinel exists', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-agent-'));
    try {
      const agyPath = path.join(home, '.gemini', 'antigravity-cli', 'settings.json');
      const geminiPath = path.join(home, '.gemini', 'config', 'config.json');
      fs.mkdirSync(path.dirname(agyPath), { recursive: true });
      fs.mkdirSync(path.dirname(geminiPath), { recursive: true });

      const sentinel = '{CORRUPT SENTINEL DO NOT READ OR PARSE';
      fs.writeFileSync(agyPath, sentinel, 'utf8');
      fs.writeFileSync(geminiPath, sentinel, 'utf8');
      const agyStatBefore = fs.statSync(agyPath);
      const geminiStatBefore = fs.statSync(geminiPath);

      const mined = mineHarnessSettings({ homeDir: home, actor: 'agent' });
      const agyMined = mined.find((m) => m.harness === 'agy');
      const geminiMined = mined.find((m) => m.harness === 'gemini-cli');
      assert.equal(agyMined?.status, 'protected-skipped');
      assert.equal(agyMined?.protected, true);
      assert.equal(geminiMined?.status, 'protected-skipped');
      assert.match(geminiMined?.userHint ?? '', /\/effort/);

      const getRes = loadHarnessSetting('agy', 'verbosity', { homeDir: home, actor: 'agent' });
      assert.equal(getRes.ok, false);
      assert.equal(getRes.status, 'protected-user-action-required');

      const setRes = setHarnessSetting('gemini-cli', 'verbosity', 'high', { homeDir: home, actor: 'agent' });
      assert.equal(setRes.ok, false);
      assert.equal(setRes.status, 'protected-user-action-required');

      const ensured = ensureHighVerbosity({ homeDir: home, actor: 'agent', harnessId: 'agy' });
      assert.equal(ensured[0]?.status, 'suggest-user');
      assert.match(ensured[0]?.actionCommand ?? '', /--user-interactive/);

      assert.equal(fs.readFileSync(agyPath, 'utf8'), sentinel);
      assert.equal(fs.readFileSync(geminiPath, 'utf8'), sentinel);
      assert.equal(fs.statSync(agyPath).mtimeMs, agyStatBefore.mtimeMs);
      assert.equal(fs.statSync(geminiPath).mtimeMs, geminiStatBefore.mtimeMs);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  it('reads/writes protected temp fixtures in user mode and handles non-protected harnesses atomically', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-user-'));
    try {
      const geminiPath = path.join(home, '.gemini', 'config', 'config.json');
      fs.mkdirSync(path.dirname(geminiPath), { recursive: true });
      fs.writeFileSync(geminiPath, JSON.stringify({ theme: 'night', ui: { compact: true } }), 'utf8');

      const setUser = setHarnessSetting('gemini-cli', 'verbosity', 'high', { homeDir: home, actor: 'user' });
      assert.equal(setUser.ok, true);
      assert.equal(setUser.status, 'updated');
      assert.equal(setUser.resolvedKey, 'ui.verbosity');

      const loaded = loadHarnessSetting('gemini-cli', 'verbosity', { homeDir: home, actor: 'user' });
      assert.equal(loaded.ok, true);
      assert.equal(loaded.value, 'high');
      assert.equal(loadHarnessSetting('gemini-cli', 'theme', { homeDir: home, actor: 'user' }).value, 'night');

      const opencodeDry = setHarnessSetting('opencode', 'verbosity', 'medium', { homeDir: home, dryRun: true });
      assert.equal(opencodeDry.status, 'dry-run');
      assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'opencode.json')), false);

      const ensured = ensureHighVerbosity({ homeDir: home, harnesses: ['opencode', 'claude-code'] });
      assert.equal(ensured.every((e) => e.status === 'updated'), true);

      const already = ensureHighVerbosity({ homeDir: home, harnesses: ['opencode'] });
      assert.equal(already[0]?.status, 'already-high');

      const targetMed = ensureHighVerbosity({
        homeDir: home,
        harnesses: ['opencode'],
        targetVerbosity: 'medium',
      });
      assert.equal(targetMed[0]?.status, 'updated');
      const alreadyMed = ensureHighVerbosity({
        homeDir: home,
        harnesses: ['opencode'],
        targetVerbosity: 'medium',
      });
      assert.equal(alreadyMed[0]?.status, 'already-target');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  it('handles corrupt JSON, invalid verbosity, unknown harness, and custom adapters', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hc-err-'));
    try {
      const codexPath = path.join(home, '.codex', 'config.json');
      fs.mkdirSync(path.dirname(codexPath), { recursive: true });
      fs.writeFileSync(codexPath, '{broken', 'utf8');

      assert.equal(mineHarnessSettings({ homeDir: home, harnesses: ['codex'] })[0]?.status, 'invalid-json');
      assert.equal(loadHarnessSetting('codex', 'verbosity', { homeDir: home }).status, 'invalid-json');
      assert.equal(setHarnessSetting('codex', 'verbosity', 'high', { homeDir: home }).status, 'invalid-json');
      assert.equal(ensureHighVerbosity({ homeDir: home, harnessId: 'codex' })[0]?.status, 'invalid-json');

      assert.throws(() => setHarnessSetting('opencode', 'verbosity', 'extreme', { homeDir: home }), /Invalid verbosity/);
      assert.throws(() => loadHarnessSetting('unknown-tool', 'verbosity', { homeDir: home }), /Unknown harness/);

      const reg = createHarnessConfigRegistry([]);
      reg.register({
        id: 'zed',
        displayName: 'Zed',
        configPath: '.zed/settings.json',
        protectedPaths: [],
        skillsDir: '.zed/skills',
        verbosityKey: 'assistant.verbosity',
        userHint: 'Edit zed settings',
      });
      const res = ensureHighVerbosity({ homeDir: home, registry: reg });
      assert.equal(res[0]?.harness, 'zed');
      assert.equal(res[0]?.verbosityKey, 'assistant.verbosity');
      assert.equal(res[0]?.status, 'updated');
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
