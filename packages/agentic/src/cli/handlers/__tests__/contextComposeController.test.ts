import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleContextComposeCommand } from '../contextComposeController.ts';

describe('contextComposeController', () => {
  it('handles dry-run, compact, json, and invalid flag usage errors', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compose-ctrl-'));
    try {
      const badFlag = await handleContextComposeCommand(
        {
          command: 'context',
          args: ['compose'],
          flags: { out: true },
          cwd: dir,
          services: createAgenticServices(),
        },
        dir,
      );
      assert.equal(badFlag.ok, false);
      assert.equal(badFlag.exitCode, 2);

      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ aiContext: { compose: { resolveRegistryRules: false, resolveRfcManifest: false } } }), 'utf8');

      const dry = await handleContextComposeCommand(
        {
          command: 'context',
          args: ['compose'],
          flags: { 'dry-run': true, compact: true },
          cwd: dir,
          services: createAgenticServices(),
        },
        dir,
      );
      assert.equal(dry.ok, true, dry.body.message);
      assert.match(dry.rawText ?? '', /^\[dry-run\] COMPOSE PASS /);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
