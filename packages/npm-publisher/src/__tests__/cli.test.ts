import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchPublishCliCommand } from '../cli.ts';

describe('npm-publisher cli', () => {
  it('renders help for unknown commands and scoped .npmrc for render-npmrc', async () => {
    const helpRes = await dispatchPublishCliCommand(['--help']);
    assert.equal(helpRes.ok, true);
    assert.equal(helpRes.body.code, 200);
    assert.match(helpRes.rawText ?? '', /Usage: build-once-spa-publish/);

    const unknownRes = await dispatchPublishCliCommand(['bogus']);
    assert.equal(unknownRes.ok, false);
    assert.equal(unknownRes.body.code, 400);

    const npmrcRes = await dispatchPublishCliCommand([
      'render-npmrc', '--registry', 'https://npm.pkg.github.com', '--scope', '@openclient', '--auth-token-env', 'GH_TOKEN',
    ]);
    assert.equal(npmrcRes.ok, true);
    assert.match(npmrcRes.rawText ?? '', /@openclient:registry=https:\/\/npm\.pkg\.github\.com\//);
    assert.match(npmrcRes.rawText ?? '', /\$\{GH_TOKEN\}/);
  });

  it('plans and dry-run publishes packages using injected runner', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-pub-cli-'));
    try {
      await fs.writeFile(path.join(dir, 'index.js'), 'export const ok = true;\n');
      await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify({
        name: '@openclient/demo',
        version: '1.0.0',
        license: 'MIT',
        main: './index.js',
      }));

      const planRes = await dispatchPublishCliCommand([
        'plan', '--packages-dir', dir, '--skip-registry-check',
      ]);
      assert.equal(planRes.ok, true);
      assert.equal(planRes.body.type, 'PUBLISH_PLAN_READY');

      const seenArgs: string[][] = [];
      const pubRes = await dispatchPublishCliCommand(
        ['publish', '--packages-dir', dir, '--skip-registry-check', '--dry-run'],
        {
          runner: async (_cmd, args) => {
            seenArgs.push([...args]);
            return {
              ok: true,
              code: 0,
              stdout: 'dry-run ok',
              stderr: '',
            };
          },
        },
      );
      assert.equal(pubRes.ok, true);
      assert.equal(pubRes.body.type, 'PUBLISH_COMPLETED');
      assert.ok(seenArgs[0]?.includes('--dry-run'));
      assert.ok(!seenArgs[0]?.includes('--provenance'));

      const noProvRes = await dispatchPublishCliCommand(
        ['publish', '--packages-dir', dir, '--skip-registry-check', '--no-provenance'],
        {
          runner: async (_cmd, args) => {
            seenArgs.push([...args]);
            return {
              ok: true,
              code: 0,
              stdout: 'ok',
              stderr: '',
            };
          },
        },
      );
      assert.equal(noProvRes.ok, true);
      assert.ok(!seenArgs[1]?.includes('--provenance'));
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
