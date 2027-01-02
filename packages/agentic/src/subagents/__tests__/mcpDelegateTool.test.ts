import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDelegateMcpServer } from '#agentic/subagents/mcpDelegateTool';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';

describe('subagents/mcpDelegateTool (#138 Slice 2)', () => {
  const validation = validateSubagentsConfig({
    verifier: {
      description: 'Runs unit tests and lint',
      taskClass: 'code-and-unit-test',
    },
  });

  it('exposes delegate_task via tools/list and enforces fail-closed guards on tools/call', async () => {
    const server = createDelegateMcpServer({
      subagents: validation.subagents,
      delegation: validation.delegation,
      recordTelemetry: false,
    });

    const listRes = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    const listed = (listRes.result as { readonly tools: readonly { readonly name: string }[] }).tools;
    assert.equal(listed.some((t) => t.name === 'delegate_task'), true);

    const dryCall = await server.handleRequest({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'delegate_task',
        arguments: {
          subagentId: 'verifier',
          objective: 'Run tests',
          harness: 'opencode',
          dryRun: true,
        },
      },
    });
    const dryResult = dryCall.result as { readonly ok: boolean; readonly dryRun: boolean };
    assert.equal(dryResult.ok, true);
    assert.equal(dryResult.dryRun, true);

    const deniedDepth = await server.handleRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'delegate_task',
        arguments: {
          subagentId: 'verifier',
          objective: 'Run tests',
          depth: 2,
          dryRun: true,
        },
      },
    });
    const deniedResult = deniedDepth.result as { readonly ok: boolean; readonly code: string };
    assert.equal(deniedResult.ok, false);
    assert.equal(deniedResult.code, 'MAX_DEPTH_EXCEEDED');
  });

  it('blocks delegate_task when kill switch is active on server', async () => {
    const server = createDelegateMcpServer({
      subagents: validation.subagents,
      killSwitchActive: true,
      recordTelemetry: false,
    });

    const res = await server.handleRequest({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'delegate_task',
        arguments: { subagentId: 'verifier', objective: 'Run tests', dryRun: true },
      },
    });
    const result = res.result as { readonly ok: boolean; readonly code: string };
    assert.equal(result.ok, false);
    assert.equal(result.code, 'KILL_SWITCH_ACTIVE');
  });
});
