import type { GovernanceCliResponse } from '../cli/types.ts';

/** Canonical `RFC-007 §2` task classes accepted by the governance stdio MCP server. */
export const GOV_MCP_TASK_CLASSES = [
  'read-only-audit',
  'docs-only',
  'code-and-unit-test',
  'ui-surface',
  'cloud-iam-or-ci',
  'release-or-incident',
] as const;

/** Union of task classes governing MCP tool exposure. */
export type GovMcpTaskClass = (typeof GOV_MCP_TASK_CLASSES)[number];

/** Minimal MCP tool descriptor returned by `tools/list` (`RFC-007 §3.4`, total `<= 600` tokens). */
export interface GovMcpToolSchema {
  readonly name: 'rfc_score' | 'check_changeset' | 'ticket_delivery';
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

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

/** Ultra-lean MCP tool catalog (`< 400` estimated tokens total, strictly `<= 600` ceiling). */
export const GOV_MCP_TOOLS: readonly GovMcpToolSchema[] = [
  {
    name: 'rfc_score',
    description: 'Run RFC-001..007 compliance score in compact mode.',
    inputSchema: {
      type: 'object',
      properties: {
        rootDir: { type: 'string' },
        baseRef: { type: 'string' },
        allFiles: { type: 'boolean' },
      },
    },
  },
  {
    name: 'check_changeset',
    description: 'Validate PR/MR/local changeset against governance policy.',
    inputSchema: {
      type: 'object',
      properties: {
        provider: { type: 'string', enum: ['github-pr', 'gitlab-mr', 'local-git'] },
        repo: { type: 'string' },
        pr: { type: 'number' },
        title: { type: 'string' },
        body: { type: 'string' },
      },
    },
  },
  {
    name: 'ticket_delivery',
    description: 'Apply 5-state delivery FSM transition (gated by kill-switch).',
    inputSchema: {
      type: 'object',
      required: ['event', 'repo'],
      properties: {
        event: { type: 'string' },
        repo: { type: 'string' },
        issues: { type: 'array', items: { type: 'number' } },
        sha: { type: 'string' },
        dryRun: { type: 'boolean' },
      },
    },
  },
];

const MUTATING_ALLOWED_CLASSES: ReadonlySet<GovMcpTaskClass> = new Set([
  'cloud-iam-or-ci',
  'release-or-incident',
]);

/** Type guard for canonical `RFC-007 §2` task classes. */
export function isGovMcpTaskClass(value: string): value is GovMcpTaskClass {
  return (GOV_MCP_TASK_CLASSES as readonly string[]).includes(value);
}

/** Returns only the tools permitted for the active `taskClass` floor. */
export function listGovMcpToolsForTaskClass(taskClass: GovMcpTaskClass): readonly GovMcpToolSchema[] {
  if (MUTATING_ALLOWED_CLASSES.has(taskClass)) return GOV_MCP_TOOLS;
  return GOV_MCP_TOOLS.filter((tool) => tool.name !== 'ticket_delivery');
}

/** Computes exact UTF-8 byte size and estimated tokens (`bytes / 4`) for the exposed MCP catalog. */
export function measureGovMcpSchemaBudget(tools: readonly GovMcpToolSchema[]): {
  readonly bytes: number;
  readonly estTokens: number;
  readonly within600TokenFloor: boolean;
} {
  const bytes = Buffer.byteLength(JSON.stringify(tools), 'utf8');
  const estTokens = Math.ceil(bytes / 4);
  return { bytes, estTokens, within600TokenFloor: estTokens <= 600 };
}

function buildToolArgv(name: GovMcpToolSchema['name'], args: Readonly<Record<string, unknown>>): string[] {
  if (name === 'rfc_score') {
    const argv = ['rfc-score', '--compact'];
    if (typeof args['rootDir'] === 'string') argv.push('--root', args['rootDir']);
    if (typeof args['baseRef'] === 'string') argv.push('--base', args['baseRef']);
    if (args['allFiles'] === true) argv.push('--all');
    return argv;
  }

  if (name === 'check_changeset') {
    const argv = ['check-changeset', '--compact'];
    if (typeof args['provider'] === 'string') argv.push('--provider', args['provider']);
    if (typeof args['repo'] === 'string') argv.push('--repo', args['repo']);

    if (typeof args['pr'] === 'number') argv.push('--pr', String(args['pr']));
    if (typeof args['title'] === 'string') argv.push('--title', args['title']);
    if (typeof args['body'] === 'string') argv.push('--body', args['body']);

    return argv;
  }

  const argv = ['ticket-delivery'];
  if (typeof args['event'] === 'string') argv.push('--event', args['event']);
  if (typeof args['repo'] === 'string') argv.push('--repo', args['repo']);

  if (Array.isArray(args['issues']) && args['issues'].length > 0) argv.push('--issues', args['issues'].join(','));
  if (typeof args['sha'] === 'string') argv.push('--sha', args['sha']);
  if (args['dryRun'] === true) argv.push('--dry-run');

  return argv;
}

/** Processes one JSON-RPC 2.0 MCP message and returns a response (or `null` for notifications). */
export async function handleGovMcpMessage(
  request: JsonRpcRequest,
  options: {
    readonly taskClass: GovMcpTaskClass;
    readonly cwd: string;
    readonly dispatch: GovMcpDispatcher;
    readonly resolveEnv?: (key: string) => string | undefined;
  },
): Promise<JsonRpcResponse | null> {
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
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${request.method}` } };
  }

  const params = request.params ?? {};
  const toolName = typeof params['name'] === 'string' ? params['name'] : '';
  const toolArgs = (params['arguments'] && typeof params['arguments'] === 'object')
    ? (params['arguments'] as Readonly<Record<string, unknown>>)
    : {};

  const matched = allowedTools.find((t) => t.name === toolName);
  if (!matched) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32003, message: `Tool "${toolName}" is not permitted under taskClass "${options.taskClass}".` },
    };
  }

  const envFn = options.resolveEnv ?? ((key: string) => process.env[key]);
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
}
