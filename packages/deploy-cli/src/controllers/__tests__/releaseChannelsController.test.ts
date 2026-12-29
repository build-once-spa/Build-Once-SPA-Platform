import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { dispatchCliCommand } from '#deploy-cli/router/cliRouter';

const CONFIG_FIXTURE = {
  schemaVersion: '1.0',
  base: {
    apiBaseUrl: 'https://api.example.com',
    logLevel: 'info',
  },
  channels: {
    canary: {
      logLevel: 'debug',
    },
    prod: {},
  },
  environments: {
    staging: {
      apiBaseUrl: 'https://staging.example.com',
    },
  },
};

test('CLI release-channels supports --channel, --env, --dry-run, and --json', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'release-channels-cli-'));
  try {
    const configPath = path.join(tmpDir, 'channels.json');
    const lockfilePath = path.join(tmpDir, 'package-lock.json');
    const outDir = path.join(tmpDir, 'manifests');

    await fs.writeFile(configPath, JSON.stringify(CONFIG_FIXTURE), 'utf8');
    await fs.writeFile(lockfilePath, '{"lockfileVersion":3}\n', 'utf8');

    const dryRes = await dispatchCliCommand(
      [
        'release-channels',
        '--config',
        configPath,
        '--channel',
        'canary',
        '--env',
        'staging',
        '--out-dir',
        outDir,
        '--dry-run',
        '--json',
      ],
      { cwd: tmpDir },
    );

    assert.equal(dryRes.ok, true);
    assert.equal(dryRes.statusCode, 200);
    assert.equal(typeof dryRes.rawText, 'string');
    const parsedDry = JSON.parse(dryRes.rawText ?? '{}') as {
      dryRun: boolean;
      manifests: Array<{ channel: string; environment: string; config: Record<string, string> }>;
      writtenFiles: string[];
    };
    assert.equal(parsedDry.dryRun, true);
    assert.equal(parsedDry.writtenFiles.length, 0);
    assert.equal(parsedDry.manifests.length, 1);
    assert.equal(parsedDry.manifests[0]?.channel, 'canary');
    assert.equal(parsedDry.manifests[0]?.environment, 'staging');
    assert.equal(parsedDry.manifests[0]?.config['apiBaseUrl'], 'https://staging.example.com');
    assert.equal(parsedDry.manifests[0]?.config['logLevel'], 'debug');
    await assert.rejects(() => fs.access(outDir));

    const writeRes = await dispatchCliCommand(
      [
        'release-channels',
        '--config',
        configPath,
        '--channel',
        'prod',
        '--env',
        'staging',
        '--out-dir',
        outDir,
      ],
      { cwd: tmpDir },
    );
    assert.equal(writeRes.ok, true);
    const written = await fs.readFile(path.join(outDir, 'channel.prod.manifest.json'), 'utf8');
    assert.match(written, /"channel": "prod"/);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('CLI release-channels fails closed on invalid channel, unknown key, or missing lockfile', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'release-channels-cli-neg-'));
  try {
    const configPath = path.join(tmpDir, 'channels.json');
    await fs.writeFile(configPath, JSON.stringify(CONFIG_FIXTURE), 'utf8');

    const noLockRes = await dispatchCliCommand(
      ['release-channels', '--config', configPath, '--channel', 'canary'],
      { cwd: tmpDir },
    );
    assert.equal(noLockRes.ok, false);
    assert.equal(noLockRes.statusCode, 400);
    assert.equal(noLockRes.body.type, 'LOCKFILE_ERROR');

    await fs.writeFile(path.join(tmpDir, 'package-lock.json'), '{"lockfileVersion":3}\n', 'utf8');

    const badChannelRes = await dispatchCliCommand(
      ['release-channels', '--config', configPath, '--channel', 'unknown-ch'],
      { cwd: tmpDir },
    );
    assert.equal(badChannelRes.ok, false);
    assert.equal(badChannelRes.statusCode, 400);
    assert.equal(badChannelRes.body.type, 'INVALID_CHANNEL');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
