import { CLI_RESPONSE_TYPE } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import readline from 'node:readline';
import { handleGovMcpMessage, type GovMcpDispatcher, type JsonRpcRequest } from '#mcp/govMcpServer.ts';
import {
  GOV_MCP_TASK_CLASSES,
  isGovMcpTaskClass,
  listGovMcpToolsForTaskClass,
  measureGovMcpSchemaBudget,
  type GovMcpTaskClass,
} from '#mcp/govMcpTools.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseJsonRpcRequest = (line: string): JsonRpcRequest | null => {
  const raw: unknown = JSON.parse(line);
  if (!isRecord(raw)) return null;

  const method = raw['method'];
  if (typeof method !== 'string') return null;

  const jsonrpc = typeof raw['jsonrpc'] === 'string' ? raw['jsonrpc'] : undefined;
  const rawId = raw['id'];
  const id = typeof rawId === 'string' || typeof rawId === 'number' || rawId === null ? rawId : undefined;
  const params = isRecord(raw['params']) ? raw['params'] : undefined;

  return {
    method,
    ...(jsonrpc === undefined ? {} : { jsonrpc }),
    ...(id === undefined ? {} : { id }),
    ...(params === undefined ? {} : { params }),
  };
};

/** Creates the `build-once-gov mcp [--task-class <cls>] [--describe]` CLI handler. */
export const createMcpCommandHandler = (dispatch: GovMcpDispatcher) => {
  return async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
    const rawClass = getOptionalFlag(event.flags, 'task-class') ?? 'code-and-unit-test';
    if (!isGovMcpTaskClass(rawClass)) {
      return createGovFailure(
        'Invalid Task Class',
        `--task-class must be one of: ${GOV_MCP_TASK_CLASSES.join(', ')}.`,
        HTTP_STATUS.BAD_REQUEST,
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
        HTTP_STATUS.OK,
        event.flags['compact'] ? compactLine : undefined,
      );
    }

    const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of rl) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      let parsed: JsonRpcRequest | null;
      try {
        parsed = parseJsonRpcRequest(trimmed);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stdout.write(`${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: `Parse error: ${msg}` },
        })}\n`);
        continue;
      }

      if (!parsed) {
        process.stdout.write(`${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: 'Invalid Request' },
        })}\n`);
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
      statusCode: HTTP_STATUS.OK,
      ok: true,
      body: {
        code: HTTP_STATUS.OK,
        type: CLI_RESPONSE_TYPE.OK,
        message: 'MCP stdio session ended',
      },
    };
  };
};
