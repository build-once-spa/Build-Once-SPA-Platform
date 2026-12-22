import readline from 'node:readline';
import {
  GOV_MCP_TASK_CLASSES,
  handleGovMcpMessage,
  isGovMcpTaskClass,
  listGovMcpToolsForTaskClass,
  measureGovMcpSchemaBudget,
  type GovMcpDispatcher,
  type GovMcpTaskClass,
  type JsonRpcRequest,
} from '../mcp/index.ts';
import { getOptionalFlag } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** Creates the `build-once-gov mcp [--task-class <cls>] [--describe]` CLI handler. */
export function createMcpCommandHandler(dispatch: GovMcpDispatcher) {
  return async function handleMcp(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
    const rawClass = getOptionalFlag(event.flags, 'task-class') ?? 'code-and-unit-test';
    if (!isGovMcpTaskClass(rawClass)) {
      return createGovFailure(
        'Invalid Task Class',
        `--task-class must be one of: ${GOV_MCP_TASK_CLASSES.join(', ')}.`,
        400,
      );
    }

    const taskClass: GovMcpTaskClass = rawClass;
    const tools = listGovMcpToolsForTaskClass(taskClass);
    const budget = measureGovMcpSchemaBudget(tools);

    if (event.flags['describe']) {
      const compactLine = `MCP build-once-gov taskClass=${taskClass} tools=[${tools.map((t) => t.name).join(',')}] schema=${budget.bytes}B (~${budget.estTokens} tok, <=600=${budget.within600TokenFloor})`;
      return createGovSuccess(
        'MCP server schema described',
        { taskClass, tools, budget },
        200,
        event.flags['compact'] ? compactLine : undefined,
      );
    }

    const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      let parsed: JsonRpcRequest;
      try {
        parsed = JSON.parse(trimmed) as JsonRpcRequest;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${msg}` } })}\n`);
        continue;
      }

      const response = await handleGovMcpMessage(parsed, {
        taskClass,
        cwd: event.cwd,
        dispatch,
        resolveEnv: event.services.resolveEnv,
      });
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    }

    return {
      statusCode: 200,
      ok: true,
      body: { code: 200, type: 'OK', message: 'MCP stdio session ended' },
    };
  };
}
