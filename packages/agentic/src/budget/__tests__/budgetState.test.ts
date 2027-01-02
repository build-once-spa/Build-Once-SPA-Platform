import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  createEmptyBudgetState,
  loadBudgetState,
  raiseBudgetWindow,
  resetBudgetState,
  resolveBudgetStatePath,
  saveBudgetState,
} from '../budgetState.ts';

describe('budget/budgetState (#422)', () => {
  it('creates, persists, raises, and resets budget state JSON cleanly', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agentic-budget-state-'));
    try {
      const statePath = resolveBudgetStatePath(tmp);
      const initial = createEmptyBudgetState();
      assert.equal(initial.schemaVersion, '1.0');
      saveBudgetState(statePath, initial);

      const loaded = loadBudgetState(statePath);
      assert.equal(loaded.counters.toolCalls, 0);

      const raised = raiseBudgetWindow(statePath, {
        extraCalls: 10,
        extraUsd: 2,
        extraTokens: 10000,
        reason: 'Phase 2',
      });
      assert.equal(raised.windowExtension.extraCalls, 10);
      assert.equal(raised.windowExtension.extraUsd, 2);
      assert.equal(raised.windowExtension.extraTokens, 10000);
      assert.equal(raised.grants.length, 1);

      const reset = resetBudgetState(statePath);
      assert.equal(reset.windowExtension.extraCalls, 0);
      assert.equal(reset.grants.length, 0);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
