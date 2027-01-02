import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchCliCommand } from '#deploy-cli/router/cliRouter';

describe('deploy-cli controllers configController', () => {
  it('routes build-once-spa config validate for valid and invalid payloads', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cfg-'));
    try {
      const cfgFile = path.join(dir, 'runtime-config.json');
      await fs.writeFile(
        cfgFile,
        JSON.stringify({
          schemaVersion: '1.0.0',
          environment: 'staging',
          values: { API_BASE_URL: 'https://api.example.com' },
        }),
      );

      const ok = await dispatchCliCommand(
        [
          'config',
          'validate',
          '--file',
          cfgFile,
          '--allowlist',
          'API_BASE_URL',
          '--require-schema-version',
        ],
        { cwd: dir },
      );
      assert.equal(ok.ok, true);
      assert.equal(ok.statusCode, 200);

      const leaked = await dispatchCliCommand(
        [
          'config',
          'validate',
          '--json',
          JSON.stringify({ schemaVersion: '1.0.0', values: { API_SECRET: 'nope' } }),
        ],
        { cwd: dir },
      );
      assert.equal(leaked.ok, false);
      assert.equal(leaked.statusCode, 400);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('routes build-once-spa config resolve with env file, defaults, and ambient scan', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-cfg-res-'));
    try {
      const envFile = path.join(dir, 'env.json');
      await fs.writeFile(
        envFile,
        JSON.stringify({
          PUBLIC_API_URL: 'https://edge.example.com',
          GITHUB_TOKEN: 'ghp_1234567890abcdefghijklmnop',
        }),
      );

      const ok = await dispatchCliCommand(
        [
          'config',
          'resolve',
          '--env-file',
          envFile,
          '--allowlist',
          'PUBLIC_API_URL,APP_MODE',
          '--defaults',
          '{"APP_MODE":"preview"}',
          '--environment',
          'pr-142',
          '--scan-ambient',
        ],
        { cwd: dir },
      );
      assert.equal(ok.ok, true);
      assert.equal(ok.statusCode, 200);
      assert.equal(JSON.stringify(ok.body.data).includes('ghp_1234567890abcdefghijklmnop'), false);

      const badAction = await dispatchCliCommand(['config', 'unknown'], { cwd: dir });
      assert.equal(badAction.ok, false);
      assert.equal(badAction.statusCode, 400);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
