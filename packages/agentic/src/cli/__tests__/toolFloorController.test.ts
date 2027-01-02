import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticToolFloor } from '../toolFloorController.ts';

describe('agentic cli toolFloorController', () => {
  it('evaluates --check-tool and filters --tools-json under active task class and kill switch', async () => {
    const services = { loadGovernanceConfig };
    const bad = await handleAgenticToolFloor({
      command: 'tool-floor',
      flags: {},
      cwd: process.cwd(),
      services,
    });
    assert.equal(bad.statusCode, 400);

    const denied = await handleAgenticToolFloor({
      command: 'tool-floor',
      flags: { 'task-class': 'cloud-iam-or-ci', 'check-tool': 'gh_pr_create', 'kill-switch': true },
      cwd: process.cwd(),
      services,
    });
    assert.equal(denied.statusCode, 403);

    const filtered = await handleAgenticToolFloor({
      command: 'tool-floor',
      flags: {
        'task-class': 'read-only-audit',
        'tools-json': JSON.stringify([{ name: 'read_file', capability: 'file-read' }, { name: 'write_file', mutating: true }]),
        compact: true,
      },
      cwd: process.cwd(),
      services,
    });
    assert.equal(filtered.statusCode, 200);
    assert.match(filtered.rawText ?? '', /exposed=1 blocked=1/);
  });
});
