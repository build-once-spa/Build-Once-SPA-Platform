import { readGovernanceEnv } from '#config/defaults/envDefaults.ts';
import type { GovernanceCliResponse } from '../cli/core/types.ts';
import {
  buildToolArgv,
  listGovMcpToolsForTaskClass,
  type GovMcpTaskClass,
} from './govMcpTools.ts';

/** Incoming JSON-RPC 2.0 request/notification envelope. */
export interface JsonRpcRequest {
  readonly jsonrpc?: string;
  readonly id?: string | number | null;
  readonly method: string;
  readonly params?: Readonly<Record<string, unknown>>;
}

/** Outgoing JSON-RPC 2.0 response envelope. */
export interface JsonRpcResponse {
  readonly jsonrpc: '2.0';
  readonly id: string | number | null;
  readonly result?: unknown;
  readonly error?: { readonly code: number; readonly message: string; readonly data?: unknown };
}

/** Injected dispatch function decoupling the MCP server from `cli/router.ts` (acyclic DAG). */
export type GovMcpDispatcher = (
  argv: readonly string[],
  options?: { cwd?: string },
) => Promise<GovernanceCliResponse>;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Processes one JSON-RPC 2.0 MCP message and returns a response (or `null` for notifications). */
export const handleGovMcpMessage = async (
  request: JsonRpcRequest,
  options: {
    readonly taskClass: GovMcpTaskClass;
    readonly cwd: string;
    readonly dispatch: GovMcpDispatcher;
    readonly resolveEnv?: (key: string) => string | undefined;
  },
): Promise<JsonRpcResponse | null> => {
  const id = request.id ?? null;
  if (request.method === 'notifications/initialized') return null;

  if (request.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'build-once-gov', version: '0.1.0' },
      },
    };
  }

  if (request.method === 'ping') return { jsonrpc: '2.0', id, result: {} };

  const allowedTools = listGovMcpToolsForTaskClass(options.taskClass);
  if (request.method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: allowedTools } };
  }

  if (request.method !== 'tools/call') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${request.method}` },
    };
  }

  const params = request.params ?? {};
  const toolName = typeof params['name'] === 'string' ? params['name'] : '';
  const rawArgs = params['arguments'];
  const toolArgs: Readonly<Record<string, unknown>> = isRecord(rawArgs) ? rawArgs : {};

  const matched = allowedTools.find((t) => t.name === toolName);
  if (!matched) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32003, message: `Tool "${toolName}" is not permitted under taskClass "${options.taskClass}".` },
    };
  }

  const envFn = options.resolveEnv ?? readGovernanceEnv;
  const ks = (envFn('AGENTIC_KILL_SWITCH') ?? '').trim().toLowerCase();
  if (matched.name === 'ticket_delivery' && toolArgs['dryRun'] !== true && (ks === '1' || ks === 'true' || ks === 'on')) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32009, message: 'AGENTIC_KILL_SWITCH is active; ticket_delivery halted (pass dryRun: true to preview).' },
    };
  }

  const cliRes = await options.dispatch(buildToolArgv(matched.name, toolArgs), { cwd: options.cwd });
  const text = cliRes.rawText ?? cliRes.body.message;
  return {
    jsonrpc: '2.0',
    id,
    result: {
      isError: !cliRes.ok,
      content: [{ type: 'text', text }],
    },
  };
};
