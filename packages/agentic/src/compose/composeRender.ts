import type {
  ComposeManifest,
  ComposeResolvedRuleEntry,
  ComposeSourceRecord,
  ResolvedAiContextComposeConfig,
} from './types.ts';

/** Collected source record coupled with its sanitized UTF-8 body for verbatim embedding. */
export interface CollectedComposeSource {
  readonly record: ComposeSourceRecord;
  readonly body: string;
}

/** Deterministically renders composed Markdown wrapping sources in `BEGIN/END VERBATIM SOURCE` blocks. */
export const renderComposedMarkdown = (
  resolved: ResolvedAiContextComposeConfig,
  sources: readonly CollectedComposeSource[],
  resolvedEntries: readonly ComposeResolvedRuleEntry[],
  counts: ComposeManifest['counts'],
): string => {
  const lines: string[] = [
    resolved.header.trim(),
    `# ${resolved.title.trim()}`,
    '',
    '## Composition Summary',
    `- Sources embedded verbatim: ${counts.sources}`,
    `- Registry rules resolved (global + workspace): ${counts.registryRules}`,
    `- RFC manifest active rules resolved: ${counts.rfcActiveRules}`,
    `- RFC manifest aliases resolved: ${counts.rfcAliases}`,
    `- Total resolved rules: ${counts.resolvedTotal}`,
    '',
    '## Verbatim Sources',
  ];

  for (const src of sources) {
    lines.push(
      `<!-- BEGIN VERBATIM SOURCE path="${src.record.path}" bytes=${src.record.bytes} sha256=${src.record.sha256} -->`,
      src.body,
      `<!-- END VERBATIM SOURCE path="${src.record.path}" -->`,
      '',
    );
  }

  const registryEntries = resolvedEntries.filter((e) => e.source === 'registry');
  if (registryEntries.length > 0) {
    lines.push('## Resolved Registry Rules (Global & Workspace)', '');
    for (const e of registryEntries) {
      lines.push(`### ${e.id} (${e.scope ?? 'global'} / ${e.tier ?? 'MUST'}) — ${e.title}`, `Source: \`${e.location}\``, '', e.text, '');
    }
  }

  const manifestEntries = resolvedEntries.filter((e) => e.source === 'manifest');
  if (manifestEntries.length > 0) {
    lines.push('## Resolved RFC Manifest Rules & Aliases', '');
    for (const e of manifestEntries) {
      const aliasNote = e.id === e.canonicalId ? '' : ` -> ${e.canonicalId}`;
      lines.push(`### ${e.id}${aliasNote} (${e.kind}) — ${e.title}`, ...(e.warning ? [`Warning: ${e.warning}`] : []), '', e.text, '');
    }
  }

  return `${lines.join('\n').trimEnd()}\n`;
};
