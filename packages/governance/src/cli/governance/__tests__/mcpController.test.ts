import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { createMcpCommandHandler } from '../mcpController.ts';

describe('mcpController', () => {
  it('rejects invalid task classes and describes compact MCP schema for valid classes', async () => {
    const handler = createMcpCommandHandler(async () => ({
      statusCode: 200,
      ok: true,
      body: { code: 200, type: 'OK', message: 'ok' },
    }));

    const bad = await handler({
      command: 'mcp',
      flags: { 'task-class': 'invalid' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(bad.statusCode, 400);

    const desc = await handler({
      command: 'mcp',
      flags: { 'task-class': 'read-only-audit', describe: true, compact: true },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(desc.ok, true);
    assert.match(desc.rawText ?? '', /MCP build-once-gov taskClass=read-only-audit/);
  });
});
