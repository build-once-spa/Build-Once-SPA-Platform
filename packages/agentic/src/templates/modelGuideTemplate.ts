import {
  checkTemplateDrift,
  sanitizeTemplateText,
  substituteTemplatePlaceholders,
  validateRenderedTemplate,
} from './templateRenderer.ts';
import type {
  ModelCostRoutingRule,
  ModelGuideTemplateConfig,
  ModelRoleTierOverlay,
  RenderedTemplateResult,
  TemplateDriftResult,
  TemplateSectionOverlay,
  TemplateValidationFinding,
} from './types.ts';

const DEFAULT_MAX_TEMPLATE_BYTES = 12_288;
const DEFAULT_TITLE = 'Model Selection & Cost-Routing Guide';
const DEFAULT_DESCRIPTION =
  'Vendor-neutral role tiers (`Planner`, `Executor`, `Mechanical`) and `C0`–`C3` cost-routing rules for portable agent workflows.';

/** Built-in vendor-neutral Role Tiers (`Planner`, `Executor`, `Mechanical`). */
export const DEFAULT_MODEL_ROLE_TIERS: readonly ModelRoleTierOverlay[] = [
  {
    tier: 'planner',
    title: 'Planner',
    primaryCapabilities: ['Architecture design, RFC authoring, and multi-file root-cause triage', 'Security/IAM contract review and ambiguous failure investigation'],
    defaultModels: ['Primary frontier subscription pool (`C2`)', 'Open-routed reasoning API (`C3` burst)'],
    guardrails: ['Require explicit plan/ticket gates before irreversible Zone 1 operations.'],
  },
  {
    tier: 'executor',
    title: 'Executor',
    primaryCapabilities: ['Scoped feature implementation, strict-typed refactoring, and unit/wire test authoring', 'Documentation updates and multi-file edits within an approved plan'],
    defaultModels: ['Hosted free tier on public OSS (`C1`)', 'Subscription pool (`C2`) on private repos'],
    guardrails: ['Verify typecheck, lint, build, and behavioral tests after the final edit.'],
  },
  {
    tier: 'mechanical',
    title: 'Mechanical',
    primaryCapabilities: ['Formatting, single-file typo/lint fixes, boilerplate generation, and log summarization', 'Deterministic search/grep and read-only triage checks'],
    defaultModels: ['Local open-weight runtime (`C0`)', 'Hosted free tier (`C1` on `public-oss`)'],
    guardrails: ['Never route `private-repo` or `restricted-local` code through ad/training-funded `C1` pools.'],
  },
];

/** Built-in vendor-neutral `C0`–`C3` cost-routing rules aligned with `resolveAgentTarget`. */
export const DEFAULT_MODEL_COST_RULES: readonly ModelCostRoutingRule[] = [
  {
    costClass: 'C0',
    label: 'Local Free',
    allowedDataClasses: ['public-oss', 'private-repo', 'restricted-local'],
    preferredFor: 'Offline work, `restricted-local` code, and `mechanical` tasks',
    escalationRule: 'Escalate to `C1`/`C2` only when context or capability floor is unmet',
  },
  {
    costClass: 'C1',
    label: 'Hosted Free',
    allowedDataClasses: ['public-oss'],
    preferredFor: '`public-oss` `mechanical` and scoped `executor` work',
    escalationRule: 'Blocked on `private-repo`/`restricted-local`; fail over to `C2` on quota exhaustion',
  },
  {
    costClass: 'C2',
    label: 'Subscription Included',
    allowedDataClasses: ['public-oss', 'private-repo'],
    preferredFor: 'Default `planner` and `private-repo` `executor` workloads',
    escalationRule: 'Shift traffic to sibling `C2` pool when remaining quota drops below `20%`',
  },
  {
    costClass: 'C3',
    label: 'PAYG Metered',
    allowedDataClasses: ['public-oss', 'private-repo'],
    preferredFor: 'Bounded burst fallback when `C0`–`C2` pools are exhausted',
    escalationRule: 'Enforce per-MTok spend ceiling; require explicit burst justification',
  },
];

const mergeByKey = <T>(base: readonly T[], overrides: readonly T[] | undefined, keyOf: (item: T) => string): readonly T[] => {
  if (!overrides || overrides.length === 0) return base;
  const map = new Map<string, T>(base.map((entry) => [keyOf(entry), entry]));
  for (const entry of overrides) map.set(keyOf(entry), entry);
  return [...map.values()];
};

const renderRoleTierSection = (tiers: readonly ModelRoleTierOverlay[]): string => {
  const blocks = tiers.map((tier) => {
    const caps = tier.primaryCapabilities.map((c) => `  - ${c}`);
    const models = (tier.defaultModels ?? []).length > 0 ? [`- **Recommended Tiers:** ${(tier.defaultModels ?? []).join('; ')}`] : [];
    const guards = (tier.guardrails ?? []).map((g) => `- **Guardrail:** ${g}`);
    return [
      `### ${tier.title ?? tier.tier} (\`${tier.tier}\`)`,
      '',
      '- **Capabilities:**',
      ...caps,
      ...models,
      ...guards,
    ].join('\n');
  });
  return ['## Role Tiers', '', ...blocks].join('\n');
};

const renderCostTable = (rules: readonly ModelCostRoutingRule[]): string => {
  const rows = rules.map(
    (r) => `| \`${r.costClass}\` | ${r.label} | ${r.allowedDataClasses.map((d) => `\`${d}\``).join(', ')} | ${r.preferredFor} | ${r.escalationRule} |`,
  );
  return [
    '## Cost-Routing Rules (`C0`–`C3`)',
    '',
    '| Cost Class | Label | Allowed Data | Preferred Workload | Escalation Rule |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...rows,
  ].join('\n');
};

const renderExtraSections = (sections?: readonly TemplateSectionOverlay[]): readonly string[] =>
  [...(sections ?? [])]
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.heading.localeCompare(b.heading))
    .map((sec) => `## ${sec.heading.trim()}\n\n${sec.body.trim()}`);

/** Deterministically renders a vendor-neutral model-guide Markdown template with consumer overlays. */
export const renderModelGuideTemplate = (config: ModelGuideTemplateConfig = {}): RenderedTemplateResult => {
  const maxBytes = config.maxBytes ?? DEFAULT_MAX_TEMPLATE_BYTES;
  const parts = [
    `# ${(config.title ?? DEFAULT_TITLE).trim()}`,
    (config.description ?? DEFAULT_DESCRIPTION).trim(),
    renderRoleTierSection(mergeByKey(DEFAULT_MODEL_ROLE_TIERS, config.roleTiers, (t) => t.tier)),
    renderCostTable(mergeByKey(DEFAULT_MODEL_COST_RULES, config.costRoutingRules, (r) => r.costClass)),
    ...renderExtraSections(config.extraSections),
  ];

  const substituted = substituteTemplatePlaceholders(`${parts.join('\n\n')}\n`, config.variables);
  const sanitized = sanitizeTemplateText(substituted.text, config.sanitizeWorkstationPaths !== false);
  const findings: TemplateValidationFinding[] = [...validateRenderedTemplate(sanitized.text, {
    label: 'model-guide',
    maxBytes,
    unresolvedPlaceholders: substituted.unresolved,
  })];

  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    findings.push({
      code: 'invalid-template-input',
      severity: 'error',
      field: 'maxBytes',
      message: 'maxBytes must be positive.',
    });
  }

  return {
    kind: 'model-guide',
    markdown: sanitized.text,
    bytes: Buffer.byteLength(sanitized.text, 'utf8'),
    maxBytes,
    placeholdersResolved: substituted.resolved,
    sanitizedPathCount: sanitized.sanitizedCount,
    findings,
    ok: findings.every((f) => f.severity !== 'error'),
  };
};

/** Checks determinism and drift of the rendered model-guide template against existing Markdown. */
export const checkModelGuideDrift = (
  existingMarkdown: string | null,
  config: ModelGuideTemplateConfig = {},
): TemplateDriftResult => checkTemplateDrift(() => renderModelGuideTemplate(config), existingMarkdown);
