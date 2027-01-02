import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticObserve } from '../observeController.ts';

describe('agentic cli observeController', () => {
  it('records session telemetry and emits summary and PR summary views', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-obs-'));
    try {
      const services = { loadGovernanceConfig };
      const usage = await handleAgenticObserve({
        command: 'observe',
        args: ['bogus'],
        flags: {},
        cwd: dir,
        services,
      });
      assert.equal(usage.statusCode, 400);

      const rec = await handleAgenticObserve({
        command: 'observe',
        args: ['record'],
        flags: {
          repo: 'org/repo', 'task-class': 'docs-only', tool: 'codex', model: 'm1', 'cost-class': 'C0',
        },
        cwd: dir,
        services,
      });
      assert.equal(rec.statusCode, 200);

      const summary = await handleAgenticObserve({
        command: 'observe', args: ['summary'], flags: { 'agy-remaining-pct': '10', compact: true }, cwd: dir, services,
      });
      assert.equal(summary.statusCode, 200);
      assert.match(summary.rawText ?? '', /LOW_SUBSCRIPTION_QUOTA/);

      const pr = await handleAgenticObserve({
        command: 'observe', args: ['pr-summary'], flags: {}, cwd: dir, services,
      });
      assert.equal(pr.statusCode, 200);
      assert.match(pr.rawText ?? '', /Agent Session Telemetry/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
