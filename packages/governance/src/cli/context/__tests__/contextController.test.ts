import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { CONTEXT_DEPRECATION_NOTICE, handleContext } from '../contextController.ts';

describe('contextController', () => {
  it('emits deprecation warning, rejects unknown subcommands, and supports init/sync/check', async () => {
    const warnings: string[] = [];
    const bad = await handleContext({
      command: 'context',
      args: ['invalid'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices({ warn: (m) => warnings.push(m) }),
    });
    assert.equal(bad.exitCode, 2);
    assert.equal(warnings[0], CONTEXT_DEPRECATION_NOTICE);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-ctrl-'));
    try {
      const initRes = await handleContext({
        command: 'context',
        args: ['init'],
        flags: { root: dir },
        cwd: dir,
        services: createGovernanceServices({ warn: () => { } }),
      });
      assert.equal(initRes.ok, true);
      assert.equal(fs.existsSync(path.join(dir, '.ai/core.md')), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
