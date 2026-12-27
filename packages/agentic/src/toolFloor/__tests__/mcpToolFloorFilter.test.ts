import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFilteredMcpServer } from '../mcpToolFloorFilter.ts';

describe('agentic toolFloor mcpToolFloorFilter', () => {
  it('filters tools/list and blocks denied tools/call with JSON-RPC error', async () => {
    const server = createFilteredMcpServer({
      taskClass: 'read-only-audit',
      tools: [
        { name: 'read_file', capability: 'file-read' },
        { name: 'write_file', capability: 'source-write', mutating: true },
      ],
      executeTool: async (name) => ({ executed: name }),
    });

    const init = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    assert.ok(init.result);

    const list = await server.handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.deepEqual(list.result, { tools: [{ name: 'read_file', capability: 'file-read' }] });

    const okCall = await server.handleRequest({
      jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_file', arguments: {} },
    });
    assert.deepEqual(okCall.result, { executed: 'read_file' });

    const blockedCall = await server.handleRequest({
      jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'write_file', arguments: {} },
    });
    assert.equal(blockedCall.error?.code, -32601);
  });
});
