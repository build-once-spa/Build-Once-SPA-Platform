import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleAgenticConfig } from '../configController.ts';

describe('cli/handlers/configController (#442)', () => {
  it('supports adapters, mine, get, set, ensure-verbosity and enforces protected agent boundary', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cfg-cli-'));
    const services = createAgenticServices();
    try {
      const agyPath = path.join(home, '.gemini', 'antigravity-cli', 'settings.json');
      fs.mkdirSync(path.dirname(agyPath), { recursive: true });
      const sentinel = '{UNTOUCHED SENTINEL';
      fs.writeFileSync(agyPath, sentinel, 'utf8');

      const adapters = await handleAgenticConfig({
        command: 'config',
        args: ['adapters'],
        flags: { compact: true },
        cwd: home,
        services,
      });
      assert.equal(adapters.statusCode, 200);
      assert.match(adapters.rawText ?? '', /gemini-cli/);

      const blockedGet = await handleAgenticConfig({
        command: 'config',
        args: ['get'],
        flags: {
          harness: 'agy',
          key: 'verbosity',
          home,
        },
        cwd: home,
        services,
      });
      assert.equal(blockedGet.statusCode, 403);
      assert.equal(blockedGet.exitCode, 3);
      assert.equal(blockedGet.ok, false);

      const blockedSet = await handleAgenticConfig({
        command: 'config',
        args: ['set'],
        flags: {
          harness: 'agy',
          key: 'verbosity',
          value: 'high',
          home,
        },
        cwd: home,
        services,
      });
      assert.equal(blockedSet.statusCode, 403);
      assert.equal(blockedSet.exitCode, 3);
      assert.equal(fs.readFileSync(agyPath, 'utf8'), sentinel);

      const advised = await handleAgenticConfig({
        command: 'config',
        args: ['ensure-verbosity'],
        flags: {
          harness: 'all',
          home,
          compact: true,
        },
        cwd: home,
        services,
      });
      assert.equal(advised.statusCode, 200);
      assert.equal(advised.ok, true);
      assert.match(advised.rawText ?? '', /agy: suggest-user/);
      assert.equal(fs.readFileSync(agyPath, 'utf8'), sentinel);

      fs.writeFileSync(agyPath, JSON.stringify({ theme: 'light' }), 'utf8');
      const interactiveSet = await handleAgenticConfig({
        command: 'config',
        args: ['set'],
        flags: {
          harness: 'agy',
          key: 'verbosity',
          value: 'high',
          home,
          'user-interactive': true,
          json: true,
        },
        cwd: home,
        services,
      });
      assert.equal(interactiveSet.statusCode, 200);
      assert.equal(interactiveSet.exitCode, 0);

      const interactiveGet = await handleAgenticConfig({
        command: 'config',
        args: ['get'],
        flags: {
          harness: 'agy',
          key: 'verbosity',
          home,
          actor: 'user',
        },
        cwd: home,
        services,
      });
      assert.equal(interactiveGet.statusCode, 200);
      assert.equal(interactiveGet.rawText, 'agy.verbosity="high"');

      const mined = await handleAgenticConfig({
        command: 'config',
        args: ['mine'],
        flags: { harness: 'opencode', home },
        cwd: home,
        services,
      });
      assert.equal(mined.statusCode, 200);
      assert.match(mined.rawText ?? '', /opencode: status=ok verbosity=high/);

      const badSub = await handleAgenticConfig({
        command: 'config',
        args: ['nope'],
        flags: {},
        cwd: home,
        services,
      });
      assert.equal(badSub.exitCode, 2);

      const conflict = await handleAgenticConfig({
        command: 'config',
        args: ['mine'],
        flags: { actor: 'agent', 'user-interactive': true },
        cwd: home,
        services,
      });
      assert.equal(conflict.exitCode, 2);

      const badActor = await handleAgenticConfig({
        command: 'config',
        args: ['mine'],
        flags: { actor: 'root' },
        cwd: home,
        services,
      });
      assert.equal(badActor.exitCode, 2);

      const badTarget = await handleAgenticConfig({
        command: 'config',
        args: ['ensure-verbosity'],
        flags: { target: 'ultra' },
        cwd: home,
        services,
      });
      assert.equal(badTarget.exitCode, 2);

      const missingKey = await handleAgenticConfig({
        command: 'config',
        args: ['get'],
        flags: { harness: 'all', key: 'verbosity' },
        cwd: home,
        services,
      });
      assert.equal(missingKey.exitCode, 2);

      const missingVal = await handleAgenticConfig({
        command: 'config',
        args: ['set'],
        flags: { harness: 'opencode', key: 'verbosity' },
        cwd: home,
        services,
      });
      assert.equal(missingVal.exitCode, 2);

      const brokenPath = path.join(home, '.codex', 'config.json');
      fs.mkdirSync(path.dirname(brokenPath), { recursive: true });
      fs.writeFileSync(brokenPath, '{broken', 'utf8');
      assert.equal((await handleAgenticConfig({
        command: 'config',
        args: ['get'],
        flags: {
          harness: 'codex',
          key: 'verbosity',
          home,
        },
        cwd: home,
        services,
      })).exitCode, 1);
      assert.equal((await handleAgenticConfig({
        command: 'config',
        args: ['set'],
        flags: {
          harness: 'codex',
          key: 'verbosity',
          value: 'high',
          home,
        },
        cwd: home,
        services,
      })).exitCode, 1);
      assert.equal((await handleAgenticConfig({
        command: 'config',
        args: ['ensure-verbosity'],
        flags: { harness: 'codex', home },
        cwd: home,
        services,
      })).exitCode, 1);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });
});
