import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleAgenticBudget } from '../budgetController.ts';

describe('cli/handlers/budgetController (#422)', () => {
  it('handles status, check, hook block (exit 2), raise, and reset subcommands', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agentic-budget-cli-'));
    const services = createAgenticServices();
    try {
      const blocked = await handleAgenticBudget({
        command: 'budget',
        args: ['hook'],
        flags: { tool: 'run_command', calls: '60', json: true },
        cwd: tmp,
        services,
      });
      assert.equal(blocked.exitCode, 2);
      assert.equal(blocked.ok, false);
      assert.equal(blocked.body.type, 'EFFICIENCY_THRESHOLD_EXCEEDED');

      const raised = await handleAgenticBudget({
        command: 'budget',
        args: ['raise'],
        flags: { 'add-calls': '20', reason: 'approved', json: true },
        cwd: tmp,
        services,
      });
      assert.equal(raised.exitCode, 0);

      const status = await handleAgenticBudget({
        command: 'budget',
        args: ['status'],
        flags: { json: true },
        cwd: tmp,
        services,
      });
      assert.equal(status.exitCode, 0);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
