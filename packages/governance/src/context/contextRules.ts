import type {
  AiContextSettings,
  ContextFinding,
  ContextRuleRecord,
  ContextRuleRegistry,
  ContextRuleRegistryEvaluation,
  ContextRuleScope,
  ContextRuleTier,
  ContextSources,
} from './contextTypes.ts';

function errorFinding(code: ContextFinding['code'], path: string, message: string): ContextFinding {
  return { code, severity: 'error', path, message };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isRuleScope(value: unknown): value is ContextRuleScope {
  return value === 'global' || value === 'workspace' || value === 'org';
}

function isRuleTier(value: unknown): value is ContextRuleTier {
  return value === 'MUST' || value === 'SHOULD';
}

function readStringArray(value: unknown): readonly string[] | null {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (!isNonEmptyString(item)) return null;
    out.push(item);
  }
  return out;
}

function parseRule(value: unknown, path: string, findings: ContextFinding[]): ContextRuleRecord | null {
  if (!isRecord(value)) {
    findings.push(errorFinding('rule-invalid-field', path, 'Registry rule entry must be an object.'));
    return null;
  }

  const { id, scope, tier, title, cues, module: moduleName, anchor, aliases } = value;
  if (!isNonEmptyString(id) || !isRuleScope(scope) || !isRuleTier(tier) || !isNonEmptyString(title)) {
    findings.push(errorFinding('rule-invalid-field', path, `Registry rule "${String(id ?? '?')}" requires id, valid scope, tier, and title.`));
    return null;
  }
  const cueList = readStringArray(cues);
  const aliasList = aliases === undefined ? [] : readStringArray(aliases);
  if (cueList === null || cueList.length === 0 || aliasList === null || !isNonEmptyString(moduleName) || !isNonEmptyString(anchor)) {
    findings.push(errorFinding('rule-invalid-field', path, `Registry rule "${id}" requires non-empty cues, module, anchor, and valid aliases.`));
    return null;
  }

  return { id, scope, tier, title, cues: cueList, module: moduleName, anchor, ...(aliasList.length === 0 ? {} : { aliases: aliasList }) };
}

function checkAliases(records: readonly ContextRuleRecord[], path: string, findings: ContextFinding[]): void {
  const ids = new Set(records.map((record) => record.id));
  const aliasOwners = new Map<string, string>();
  for (const record of records) {
    for (const alias of record.aliases ?? []) {
      if (ids.has(alias) || aliasOwners.has(alias)) {
        findings.push(errorFinding('rule-duplicate-alias', path, `Rule alias "${alias}" collides with an active rule id or another alias.`));
        continue;
      }
      aliasOwners.set(alias, record.id);
    }
  }
}

function checkAnchors(records: readonly ContextRuleRecord[], sources: ContextSources, path: string, findings: ContextFinding[]): void {
  for (const record of records) {
    const mod = sources.modules.find((item) => item.name === record.module || `${item.name}.md` === record.module);
    if (!mod) {
      findings.push(errorFinding('rule-anchor-missing', path, `Rule "${record.id}" references missing module "${record.module}".`));
      continue;
    }
    if (!mod.body.includes(`<!-- rule:${record.anchor} -->`)) {
      findings.push(errorFinding('rule-anchor-missing', path, `Rule "${record.id}" anchor "${record.anchor}" is missing from module "${mod.name}".`));
    }
  }
}

/** Evaluates a configured rule registry against loaded context sources; returns canonical records + deterministic findings. */
export function evaluateRuleRegistry(
  sources: ContextSources,
  rules?: AiContextSettings['rules'],
): ContextRuleRegistryEvaluation {
  if (rules === undefined || rules.registryPath === undefined) return { registry: null, findings: [] };
  const registryPath = rules.registryPath;

  const source = sources.ruleRegistry;
  const path = source?.path ?? registryPath;
  if (!source || source.missing || source.raw === undefined) {
    return { registry: null, findings: [errorFinding('rules-registry-missing', path, `Rule registry not found at ${registryPath}.`)] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source.raw);
  } catch {
    return { registry: null, findings: [errorFinding('rules-registry-invalid', path, 'Rule registry is not valid JSON.')] };
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.rules)) {
    return { registry: null, findings: [errorFinding('rules-registry-invalid', path, 'Rule registry must contain a rules[] array.')] };
  }

  const findings: ContextFinding[] = [];
  const records: ContextRuleRecord[] = [];
  const seenIds = new Set<string>();

  for (const raw of parsed.rules) {
    const record = parseRule(raw, path, findings);
    if (record === null) continue;
    if (seenIds.has(record.id)) {
      findings.push(errorFinding('rule-duplicate-id', path, `Duplicate rule id "${record.id}".`));
      continue;
    }

    seenIds.add(record.id);
    records.push(record);
  }

  checkAliases(records, path, findings);
  checkAnchors(records, sources, path, findings);
  for (const verbatimId of rules.digest.verbatimIds) {
    if (!seenIds.has(verbatimId)) {
      findings.push(errorFinding('rule-verbatim-unknown', path, `Digest verbatimIds entry "${verbatimId}" is not a registered rule id.`));
    }
  }

  const schemaVersion = isNonEmptyString(parsed.schemaVersion) ? parsed.schemaVersion : '1.0';
  const version = isNonEmptyString(parsed.version) ? parsed.version : undefined;
  const registry: ContextRuleRegistry = { schemaVersion, ...(version === undefined ? {} : { version }), rules: records };
  const failed = findings.some((finding) => finding.severity === 'error');

  return { registry: failed ? null : registry, findings };
}

function tierRank(tier: ContextRuleTier): number {
  return tier === 'MUST' ? 0 : 1;
}

/** Renders the deterministic L0 rule digest (symbols + cues + contract) for the configured scope. */
export function renderRuleDigest(sources: ContextSources, rules?: AiContextSettings['rules']): string {
  if (rules === undefined || rules.registryPath === undefined || !rules.digest.enabled) return '';
  const { registry } = evaluateRuleRegistry(sources, rules);
  if (registry === null) return '';

  const verbatim = new Set(rules.digest.verbatimIds);
  const selected = registry.rules
    .filter((rule) => rule.scope === rules.scope && !verbatim.has(rule.id))
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || a.id.localeCompare(b.id));
  if (selected.length === 0) return '';

  const lines = [
    `## Rule digest (${rules.scope}; resolve before acting)`,
    '',
    `Symbols are obligations, not summaries. Before acting on any symbol, resolve its authoritative rule text from the registry (\`${rules.registryPath}\`) and its module anchor, or run \`build-once-gov context rule resolve <ID>\` / \`build-once-agentic context rule resolve <ID>\`.`,
    'Unresolvable ID → stop and report; never guess.',
    '',
    ...selected.map((rule) => `- \`${rule.id}\` (${rule.tier}; cues: ${rule.cues.join(', ')}) — ${rule.title}`),
    '',
  ];
  return lines.join('\n');
}
