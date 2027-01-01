import type { ContextRuleRecord, ContextRuleTier } from './types.ts';

interface BaseModuleMeta {
  readonly name: string;
  readonly description: string;
}

/** Five canonical base-context modules in deterministic sort order. */
export const CANONICAL_BASE_MODULES: readonly BaseModuleMeta[] = [
  { name: 'collaboration-worklog', description: 'Ticket-first flow, human gates, visible work logs, merge queues, handoffs, and workstation hygiene' },
  { name: 'docs-tooling', description: 'Problem-first plain docs, quantitative framing, doc/PR budgets, context budgets, and tooling inventory' },
  { name: 'engineering-contracts', description: 'Strict typing, modularity, explicit data contracts, and fail-fast hygiene baseline' },
  { name: 'security-privacy-hygiene', description: 'Privacy boundary, secrets hygiene, verified walkthroughs, and safety terminology baseline' },
  { name: 'verification-delivery', description: 'Evidence-first verification, behavioral tests, fail-closed workflow DAGs, and live delivery checks' },
];

const RFC_TO_MODULE: Readonly<Record<string, string>> = {
  'RFC-001': 'engineering-contracts',
  'RFC-002': 'verification-delivery',
  'RFC-003': 'security-privacy-hygiene',
  'RFC-004': 'collaboration-worklog',
  'RFC-005': 'docs-tooling',
  'RFC-006': 'collaboration-worklog',
  'RFC-007': 'verification-delivery',
};

const RFC_TO_CUES: Readonly<Record<string, readonly string[]>> = {
  'RFC-001': ['PRE-EDIT', 'PRE-VERIFY'],
  'RFC-002': ['PRE-PR', 'PRE-VERIFY'],
  'RFC-003': ['PRE-VERIFY', 'SECRET'],
  'RFC-004': ['PRE-EDIT', 'PRE-PR'],
  'RFC-005': ['DOCS', 'PRE-VERIFY'],
  'RFC-006': ['ALWAYS', 'PRE-EDIT'],
  'RFC-007': ['PRE-VERIFY'],
};

/** Resolves the deterministic target module name for a manifest rule. */
export const resolveBaseModuleForRule = (rfc: string, overrideModule?: string): string => {
  if (overrideModule && CANONICAL_BASE_MODULES.some((m) => m.name === overrideModule)) {
    return overrideModule;
  }
  return RFC_TO_MODULE[rfc] ?? 'engineering-contracts';
};

/** Resolves deterministic cue tags for a manifest rule. */
export const resolveCuesForRule = (
  rfc: string,
  tier: ContextRuleTier,
  overrideCues?: readonly string[],
): readonly string[] => {
  if (overrideCues && overrideCues.length > 0) {
    return [...new Set(overrideCues.map((c) => c.trim().toUpperCase()).filter((c) => c.length > 0))];
  }
  const base = RFC_TO_CUES[rfc] ?? ['PRE-VERIFY'];
  return tier === 'MUST' ? [...new Set(['ALWAYS', ...base])] : [...base];
};

/** Renders one anchored module Markdown file from compiled rules. */
export const renderCompiledModuleMarkdown = (
  meta: BaseModuleMeta,
  rules: readonly (ContextRuleRecord & { readonly why?: string; readonly fixSuggestion?: string })[],
): string => {
  const lines = [
    '---',
    `description: ${meta.description}`,
    '---',
    '',
    `# ${meta.name}`,
    '',
  ];
  for (const rule of rules) {
    lines.push(`<!-- rule:${rule.anchor} -->`);
    lines.push(`## ${rule.id} (${rule.tier}) — ${rule.title}`);
    if (rule.why) lines.push(`- **Why:** ${rule.why}`);
    if (rule.fixSuggestion) lines.push(`- **Fix:** ${rule.fixSuggestion}`);
    if (rule.examplesRef) lines.push(`- **Examples:** \`${rule.examplesRef}\``);
    lines.push('');
  }
  return lines.join('\n');
};
