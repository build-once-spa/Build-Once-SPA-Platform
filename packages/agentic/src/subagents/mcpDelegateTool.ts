import { createFilteredMcpServer, type FilteredMcpServer } from '../toolFloor/mcpToolFloorFilter.ts';
import type { McpToolDescriptor } from '../toolFloor/types.ts';
import type { AgenticTaskClass } from '../profiles/types.ts';
import { delegateTask } from './delegationEngine.ts';
import type { DelegateTaskInput, DelegateTaskOptions, DelegateTaskResult } from './types/delegation.ts';
import { normalizeSubagentHarnessId } from './subagentConfig.ts';

/** Canonical MCP tool descriptor for fail-closed subagent delegation (`delegate_task`). */
export const DELEGATE_TASK_MCP_TOOL: McpToolDescriptor = {
  name: 'delegate_task',
  description: 'Delegate a bounded task to a configured least-privilege subagent (fail-closed at maxDepth 1).',
  capability: 'file-read',
  mutating: false,
  zone1Canonical: false,
};

/** JSON Schema for `delegate_task` MCP tool arguments. */
export const DELEGATE_TASK_MCP_INPUT_SCHEMA: Readonly<Record<string, unknown>> = {
  type: 'object',
  required: ['subagentId', 'objective'],
  properties: {
    subagentId: { type: 'string' },
    objective: { type: 'string' },
    harness: { type: 'string', enum: ['agy', 'opencode', 'claude', 'codex', 'copilot'] },
    workspace: { type: 'string' },
    repo: { type: 'string' },
    parentSessionId: { type: 'string' },
    parentSubagentId: { type: 'string' },
    depth: { type: 'number' },
    constraints: { type: 'array', items: { type: 'string' } },
    changedPaths: { type: 'array', items: { type: 'string' } },
    acceptanceChecks: { type: 'array', items: { type: 'string' } },
    requestedTools: { type: 'array', items: { type: 'string' } },
    zone1Requested: { type: 'boolean' },
    modelId: { type: 'string' },
    dryRun: { type: 'boolean' },
  },
};

const readStringArray = (raw: unknown): readonly string[] | undefined => {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((item): item is string => typeof item === 'string');
};

const parseDelegateTaskMcpArgs = (args: Readonly<Record<string, unknown>>): DelegateTaskInput => {
  const subagentId = typeof args['subagentId'] === 'string' ? args['subagentId'].trim() : '';
  const objective = typeof args['objective'] === 'string' ? args['objective'].trim() : '';
  if (!subagentId || !objective) {
    throw new Error('delegate_task requires non-empty string arguments "subagentId" and "objective".');
  }

  const rawHarness = typeof args['harness'] === 'string' ? args['harness'] : undefined;
  const harness = rawHarness ? normalizeSubagentHarnessId(rawHarness) ?? undefined : undefined;
  const constraints = readStringArray(args['constraints']);
  const changedPaths = readStringArray(args['changedPaths']);
  const acceptanceChecks = readStringArray(args['acceptanceChecks']);
  const requestedTools = readStringArray(args['requestedTools']);

  return {
    subagentId,
    objective,
    ...(harness === undefined ? {} : { harness }),
    ...(typeof args['workspace'] === 'string' ? { workspace: args['workspace'] } : {}),
    ...(typeof args['repo'] === 'string' ? { repo: args['repo'] } : {}),
    ...(typeof args['parentSessionId'] === 'string' ? { parentSessionId: args['parentSessionId'] } : {}),
    ...(typeof args['parentSubagentId'] === 'string' ? { parentSubagentId: args['parentSubagentId'] } : {}),
    ...(typeof args['depth'] === 'number' ? { depth: args['depth'] } : {}),
    ...(constraints === undefined ? {} : { constraints }),
    ...(changedPaths === undefined ? {} : { changedPaths }),
    ...(acceptanceChecks === undefined ? {} : { acceptanceChecks }),
    ...(requestedTools === undefined ? {} : { requestedTools }),
    ...(typeof args['zone1Requested'] === 'boolean' ? { zone1Requested: args['zone1Requested'] } : {}),
    ...(typeof args['modelId'] === 'string' ? { modelId: args['modelId'] } : {}),
    ...(typeof args['dryRun'] === 'boolean' ? { dryRun: args['dryRun'] } : {}),
  };
};

/** Creates a fail-closed `delegate_task` MCP tool handler bound to `DelegateTaskOptions`. */
export const createDelegateTaskMcpHandler = (options: DelegateTaskOptions) => {
  return async (args: Readonly<Record<string, unknown>>): Promise<DelegateTaskResult> => {
    const input = parseDelegateTaskMcpArgs(args);
    return delegateTask(input, options);
  };
};

/** Creates a scoped MCP JSON-RPC 2.0 server exposing `delegate_task` behind RFC-007 tool-floor filtering. */
export const createDelegateMcpServer = (
  options: DelegateTaskOptions & { readonly taskClass?: AgenticTaskClass },
): FilteredMcpServer => {
  const executeDelegate = createDelegateTaskMcpHandler(options);
  return createFilteredMcpServer({
    taskClass: options.taskClass ?? 'code-and-unit-test',
    tools: [DELEGATE_TASK_MCP_TOOL],
    ...(options.killSwitchActive === undefined ? {} : { killSwitchActive: options.killSwitchActive }),
    executeTool: async (name, args) => {
      if (name !== 'delegate_task') {
        throw new Error(`Unsupported tool "${name}".`);
      }
      return executeDelegate(args);
    },
  });
};
