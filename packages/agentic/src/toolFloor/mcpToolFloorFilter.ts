import type { AgenticTaskClass } from '../profiles/types.ts';
import { evaluateMcpToolAccess, filterMcpToolsForTaskClass } from './toolFloorPolicy.ts';
import type { McpToolDescriptor, ToolFloorOverrides } from './types.ts';

/** Minimal MCP JSON-RPC 2.0 request envelope handled by the least-privilege filter server. */
export interface McpJsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: string | number | null;
  readonly method: string;
  readonly params?: Readonly<Record<string, unknown>>;
}

/** Minimal MCP JSON-RPC 2.0 response envelope emitted by the least-privilege filter server. */
export interface McpJsonRpcResponse {
  readonly jsonrpc: '2.0';
  readonly id: string | number | null;
  readonly result?: unknown;
  readonly error?: {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
  };
}

/** Configuration for a task-class-scoped MCP tool floor filter server. */
export interface FilteredMcpServerOptions {
  readonly taskClass: AgenticTaskClass;
  readonly tools: readonly McpToolDescriptor[];
  readonly executeTool?: (name: string, args: Readonly<Record<string, unknown>>) => Promise<unknown>;
  readonly overrides?: ToolFloorOverrides;
  readonly killSwitchActive?: boolean;
}

/** Filtered MCP JSON-RPC server exposing and executing strictly the active task class's allowed tools. */
export interface FilteredMcpServer {
  readonly taskClass: AgenticTaskClass;
  handleRequest(req: McpJsonRpcRequest): Promise<McpJsonRpcResponse>;
}

const makeError = (id: string | number | null, code: number, message: string, data?: unknown): McpJsonRpcResponse => {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } };
};

const asRecord = (value: unknown): Readonly<Record<string, unknown>> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = v;
  return out;
};

/** Creates a fail-closed MCP JSON-RPC 2.0 server that filters `tools/list` and guards `tools/call`. */
export const createFilteredMcpServer = (options: FilteredMcpServerOptions): FilteredMcpServer => {
  const toolByName = new Map(options.tools.map((tool) => [tool.name, tool]));
  const evalOpts = {
    ...(options.overrides === undefined ? {} : { overrides: options.overrides }),
    ...(options.killSwitchActive === undefined ? {} : { killSwitchActive: options.killSwitchActive }),
  };

  return {
    taskClass: options.taskClass,
    async handleRequest(req: McpJsonRpcRequest): Promise<McpJsonRpcResponse> {
      const id = req.id ?? null;

      if (req.method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: '@build-once-spa/agentic-mcp-floor', version: '0.2.0' },
          },
        };
      }

      if (req.method === 'tools/list') {
        const filtered = filterMcpToolsForTaskClass(options.tools, options.taskClass, evalOpts);
        return { jsonrpc: '2.0', id, result: { tools: filtered.exposedTools } };
      }

      if (req.method === 'tools/call') {
        const params = asRecord(req.params);
        const toolName = typeof params['name'] === 'string' ? params['name'] : '';
        const descriptor = toolByName.get(toolName);
        if (!descriptor) {
          return makeError(id, -32601, `Unknown MCP tool "${toolName}".`, { tool: toolName, taskClass: options.taskClass });
        }

        const decision = evaluateMcpToolAccess(descriptor, options.taskClass, evalOpts);
        if (!decision.allowed) {
          return makeError(id, -32601, 'Tool blocked by RFC-007 least-privilege tool floor', {
            tool: toolName,
            taskClass: options.taskClass,
            reason: decision.reason,
          });
        }

        const args = asRecord(params['arguments']);
        const output = options.executeTool ? await options.executeTool(toolName, args) : {
          ok: true,
          tool: toolName,
          dryRun: true,
        };
        return { jsonrpc: '2.0', id, result: output };
      }

      return makeError(id, -32601, `Unsupported MCP method "${req.method}".`);
    },
  };
};
