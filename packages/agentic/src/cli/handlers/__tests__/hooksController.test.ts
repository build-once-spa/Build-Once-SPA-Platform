import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleAgenticHooks } from '../hooksController.ts';

describe('cli/handlers/hooksController (#394)', () => {
  it('runs pre-tool hook cleanly under thresholds and fails closed on usage errors', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agentic-hooks-cli-'));
    const services = createAgenticServices();
    try {
      const ok = await handleAgenticHooks({
        command: 'hooks',
        args: ['run'],
        flags: { kind: 'pre-tool', tool: 'read_file', json: true },
        cwd: tmp,
        services,
      });
      assert.equal(ok.exitCode, 0);
      assert.equal(ok.ok, true);

      const bad = await handleAgenticHooks({
        command: 'hooks',
        args: ['unknown'],
        flags: { json: true },
        cwd: tmp,
        services,
      });
      assert.equal(bad.exitCode, 2);
      assert.equal(bad.ok, false);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
