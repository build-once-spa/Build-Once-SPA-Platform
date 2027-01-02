import type { ContextRuleRecord } from '../types.ts';

const CANONICAL_CUE_ORDER: readonly string[] = [
  'ALWAYS',
  'PRE-EDIT',
  'PRE-PR',
  'PRE-VERIFY',
  'DOCS',
  'SECRET',
];
const DEFAULT_L0_BUDGET_BYTES = 16384;

const sortCues = (cues: Iterable<string>): string[] => {
  return [...cues].sort((a, b) => {
    const idxA = CANONICAL_CUE_ORDER.indexOf(a);
    const idxB = CANONICAL_CUE_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });
};

const groupByCue = (rules: readonly ContextRuleRecord[], primaryOnly: boolean): Map<string, ContextRuleRecord[]> => {
  const grouped = new Map<string, ContextRuleRecord[]>();
  for (const rule of rules) {
    const effectiveCues = rule.cues.length > 0 ? rule.cues : ['ALWAYS'];
    // Rules listed under ALWAYS apply unconditionally, so omit them from phase sections to avoid ~50% digest bloat.
    const cues = effectiveCues.includes('ALWAYS')
      ? ['ALWAYS']
      : (primaryOnly ? [effectiveCues[0] ?? 'ALWAYS'] : effectiveCues);
    for (const cue of cues) {
      const list = grouped.get(cue);
      if (list) list.push(rule);
      else grouped.set(cue, [rule]);
    }
  }
  return grouped;
};

const renderCueSections = (
  grouped: Map<string, ContextRuleRecord[]>,
  mustOnlyIds: boolean,
): string[] => {
  const lines: string[] = [];
  for (const cue of sortCues(grouped.keys())) {
    const items = grouped.get(cue) ?? [];
    const musts = items.filter((r) => r.tier === 'MUST').sort((a, b) => a.id.localeCompare(b.id));
    const shoulds = items.filter((r) => r.tier === 'SHOULD').sort((a, b) => a.id.localeCompare(b.id));
    lines.push(`### ${cue}`);

    if (musts.length > 0) {
      if (mustOnlyIds) {
        lines.push(`- **MUST:** ${musts.map((r) => `\`${r.id}\``).join(', ')}`);
      } else {
        lines.push(...musts.map((r) => `- \`${r.id}\` (MUST) — ${r.title}`));
      }
    }

    if (shoulds.length > 0) {
      lines.push(`- **SHOULD:** ${shoulds.map((r) => `\`${r.id}\``).join(', ')}`);
    }
    lines.push('');
  }
  return lines;
};

/** Renders a Strategy A 2-tier cue-grouped L0 digest bounded to `maxBytes` (`<= 16,384 B`). */
export const renderCueIndexDigest = (
  selected: readonly ContextRuleRecord[],
  scope: string,
  registryDesc: string,
  options?: { readonly mustOnlyIds?: boolean; readonly maxBytes?: number },
): string => {
  const maxBytes = options?.maxBytes ?? DEFAULT_L0_BUDGET_BYTES;
  const header = [
    `## Rule digest (${scope}; cue-index, resolve before acting)`,
    '',
    `Resolve any symbol via \`build-once-agentic context rule resolve <ID>\` or ${registryDesc}. Unresolvable ID → stop and report.`,
    '',
  ];

  const attempt = (primaryOnly: boolean, mustOnlyIds: boolean): string => {
    const grouped = groupByCue(selected, primaryOnly);
    return [...header, ...renderCueSections(grouped, mustOnlyIds)].join('\n');
  };

  const initial = attempt(false, Boolean(options?.mustOnlyIds));
  if (Buffer.byteLength(initial, 'utf8') <= maxBytes) return initial;

  const compactIds = attempt(false, true);
  if (Buffer.byteLength(compactIds, 'utf8') <= maxBytes) return compactIds;

  return attempt(true, true);
};
