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
export const isGovMcpTaskClass = (value: string): value is GovMcpTaskClass => {
  return GOV_MCP_TASK_CLASSES.some((cls) => cls === value);
};

/** Returns only the tools permitted for the active `taskClass` floor. */
export const listGovMcpToolsForTaskClass = (taskClass: GovMcpTaskClass): readonly GovMcpToolSchema[] => {
  if (MUTATING_ALLOWED_CLASSES.has(taskClass)) return GOV_MCP_TOOLS;
  return GOV_MCP_TOOLS.filter((tool) => tool.name !== 'ticket_delivery');
};

/** Computes exact UTF-8 byte size and estimated tokens (`bytes / 4`) for the exposed MCP catalog. */
export const measureGovMcpSchemaBudget = (tools: readonly GovMcpToolSchema[]): {
  readonly bytes: number;
  readonly estTokens: number;
  readonly within600TokenFloor: boolean;
} => {
  const bytes = Buffer.byteLength(JSON.stringify(tools), 'utf8');
  const estTokens = Math.ceil(bytes / 4);
  return { bytes, estTokens, within600TokenFloor: estTokens <= 600 };
};

/** Builds CLI argv from an MCP tool invocation name and argument dictionary. */
export const buildToolArgv = (
  name: GovMcpToolSchema['name'],
  args: Readonly<Record<string, unknown>>,
): string[] => {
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
};
