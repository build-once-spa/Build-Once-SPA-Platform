import {
  checkTemplateDrift,
  sanitizeTemplateText,
  substituteTemplatePlaceholders,
  validateRenderedTemplate,
} from './templateRenderer.ts';
import type {
  RenderedTemplateResult,
  TaskRunbookEntry,
  TaskRunbookTemplateConfig,
  TemplateDriftResult,
  TemplateSectionOverlay,
  TemplateValidationFinding,
} from './types.ts';

const DEFAULT_MAX_RUNBOOK_BYTES = 12_288;
const DEFAULT_TITLE = 'Recurring Task Runbook';
const DEFAULT_DESCRIPTION =
  'Standard verification, context-sync, and release-readiness workflows with consumer-injectable task and command overlays.';

/** Default template variables substituted into recurring task runbooks unless overridden. */
export const DEFAULT_TASK_RUNBOOK_VARIABLES: Readonly<Record<string, string>> = {
  packageManager: 'npm',
  typecheckCommand: 'npm run typecheck',
  lintCommand: 'npm run lint',
  buildCommand: 'npm run build',
  testCommand: 'npm test',
  contextSyncCommand: 'npx build-once-agentic context sync --report',
  contextCheckCommand: 'npx build-once-agentic context check --report',
};

/** Default vendor-neutral recurring tasks shipped with the runbook template. */
export const DEFAULT_TASK_RUNBOOK_ENTRIES: readonly TaskRunbookEntry[] = [
  {
    id: 'verify-workspace',
    title: 'Verify Workspace Baseline',
    summary: 'Run full static typecheck, lint, build, and test verification after final edits.',
    roleTier: 'executor',
    commands: ['{{typecheckCommand}}', '{{lintCommand}}', '{{buildCommand}}', '{{testCommand}}'],
    verification: ['All checks exit 0 with zero skipped or relaxed assertions.'],
  },
  {
    id: 'context-sync-check',
    title: 'Sync & Validate Portable AI Context',
    summary: 'Regenerate L0 adapters and enforce byte budgets, pins, and zero secret/path leakage.',
    roleTier: 'mechanical',
    commands: ['{{contextSyncCommand}}', '{{contextCheckCommand}}'],
    verification: ['`context check` exits 0 with zero error findings.'],
  },
  {
    id: 'release-readiness',
    title: 'Pre-PR & Release Readiness Audit',
    summary: 'Confirm clean diff scope, linked tracking issue, and publish-safety hygiene.',
    roleTier: 'planner',
    commands: ['git status --short', '{{packageManager}} run build', '{{testCommand}}'],
    verification: ['PR body includes `Closes #<issue>` and verified command output.'],
  },
];

const mergeTasks = (
  base: readonly TaskRunbookEntry[],
  overlays?: readonly TaskRunbookEntry[],
  commandOverrides?: Readonly<Record<string, readonly string[]>>,
): { readonly entries: readonly TaskRunbookEntry[]; readonly unknownOverrides: readonly string[] } => {
  const byId = new Map<string, TaskRunbookEntry>(base.map((entry) => [entry.id, entry]));
  for (const overlay of overlays ?? []) byId.set(overlay.id, overlay);

  const unknownOverrides: string[] = [];
  for (const [taskId, cmds] of Object.entries(commandOverrides ?? {})) {
    const existing = byId.get(taskId);
    if (!existing) unknownOverrides.push(taskId);
    else byId.set(taskId, { ...existing, commands: [...cmds] });
  }

  return { entries: [...byId.values()], unknownOverrides };
};

const renderTaskEntry = (entry: TaskRunbookEntry): string => {
  const tierSuffix = entry.roleTier ? ` (\`${entry.roleTier}\`)` : '';
  const commands = entry.commands.map((cmd) => `\`${cmd}\``);
  const verify = (entry.verification ?? []).map((v) => `- **Verify:** ${v}`);
  const notes = (entry.notes ?? []).map((n) => `- **Note:** ${n}`);

  return [
    `## ${entry.title}${tierSuffix}`,
    '',
    `<!-- task:${entry.id} -->`,
    entry.summary,
    '',
    `- **Commands:** ${commands.join(' · ')}`,
    ...verify,
    ...notes,
    '',
    '```bash',
    ...entry.commands,
    '```',
  ].join('\n');
};

const renderExtraSections = (sections?: readonly TemplateSectionOverlay[]): readonly string[] =>
  [...(sections ?? [])]
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.heading.localeCompare(b.heading))
    .map((sec) => `## ${sec.heading.trim()}\n\n${sec.body.trim()}`);

/** Deterministically renders a recurring-task runbook template with consumer task/command/variable overlays. */
export const renderTaskRunbookTemplate = (config: TaskRunbookTemplateConfig = {}): RenderedTemplateResult => {
  const maxBytes = config.maxBytes ?? DEFAULT_MAX_RUNBOOK_BYTES;
  const merged = mergeTasks(config.defaultTasks ?? DEFAULT_TASK_RUNBOOK_ENTRIES, config.tasks, config.commandOverrides);
  const variables: Readonly<Record<string, string>> = { ...DEFAULT_TASK_RUNBOOK_VARIABLES, ...(config.variables ?? {}) };

  const parts = [
    `# ${(config.title ?? DEFAULT_TITLE).trim()}`,
    (config.description ?? DEFAULT_DESCRIPTION).trim(),
    ...merged.entries.map(renderTaskEntry),
    ...renderExtraSections(config.extraSections),
  ];

  const substituted = substituteTemplatePlaceholders(`${parts.join('\n\n')}\n`, variables);
  const sanitized = sanitizeTemplateText(substituted.text, config.sanitizeWorkstationPaths !== false);
  const findings: TemplateValidationFinding[] = [...validateRenderedTemplate(sanitized.text, {
    label: 'task-runbook',
    maxBytes,
    unresolvedPlaceholders: substituted.unresolved,
  })];

  for (const id of merged.unknownOverrides) {
    findings.push({
      code: 'invalid-template-input',
      severity: 'error',
      field: `commandOverrides.${id}`,
      message: `commandOverrides references unknown task id "${id}".`,
    });
  }

  return {
    kind: 'task-runbook',
    markdown: sanitized.text,
    bytes: Buffer.byteLength(sanitized.text, 'utf8'),
    maxBytes,
    placeholdersResolved: substituted.resolved,
    sanitizedPathCount: sanitized.sanitizedCount,
    findings,
    ok: findings.every((f) => f.severity !== 'error'),
  };
};

/** Checks determinism and drift of the rendered task-runbook template against existing Markdown. */
export const checkTaskRunbookDrift = (
  existingMarkdown: string | null,
  config: TaskRunbookTemplateConfig = {},
): TemplateDriftResult => checkTemplateDrift(() => renderTaskRunbookTemplate(config), existingMarkdown);
