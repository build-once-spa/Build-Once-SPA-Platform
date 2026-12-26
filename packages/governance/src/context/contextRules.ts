import { applyRulePatches, parseRuleRecord } from './contextRuleMerge.ts';
import type {
  AiContextSettings,
  ContextFinding,
  ContextRuleRecord,
  ContextRuleRegistry,
  ContextRuleRegistryEvaluation,
  ContextRuleRegistrySource,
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

function mergeRegistrySource(
  source: ContextRuleRegistrySource,
  ruleMap: Map<string, ContextRuleRecord>,
  findings: ContextFinding[],
  allowOverride: boolean,
): { readonly schemaVersion?: string; readonly version?: string } {
  if (source.missing || source.raw === undefined) {
    findings.push(errorFinding('rules-registry-missing', source.path, `Rule registry not found at ${source.path}.`));
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source.raw);
  } catch {
    findings.push(errorFinding('rules-registry-invalid', source.path, 'Rule registry is not valid JSON.'));
    return {};
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.rules)) {
    findings.push(errorFinding('rules-registry-invalid', source.path, 'Rule registry must contain a rules[] array.'));
    return {};
  }

  const seenInFile = new Set<string>();
  for (const raw of parsed.rules) {
    const record = parseRuleRecord(raw, source.path, findings);
    if (record === null) continue;
    if (seenInFile.has(record.id) || (!allowOverride && ruleMap.has(record.id))) {
      findings.push(errorFinding('rule-duplicate-id', source.path, `Duplicate rule id "${record.id}".`));
      continue;
    }
    seenInFile.add(record.id);
    ruleMap.set(record.id, record);
  }

  return {
    schemaVersion: isNonEmptyString(parsed.schemaVersion) ? parsed.schemaVersion : '1.0',
    version: isNonEmptyString(parsed.version) ? parsed.version : undefined,
  };
}

/** Evaluates base + local rule registries and consumer patches against context sources. */
export function evaluateRuleRegistry(
  sources: ContextSources,
  rules?: AiContextSettings['rules'],
): ContextRuleRegistryEvaluation {
  if (rules === undefined) return { registry: null, findings: [] };
  const extendedList = rules.extends ?? [];
  const patchList = rules.patches ?? [];
  const hasExtended = extendedList.length > 0;
  const hasPatches = patchList.length > 0;
  if (rules.registryPath === undefined && !hasExtended && !hasPatches) return { registry: null, findings: [] };

  const findings: ContextFinding[] = [];
  const ruleMap = new Map<string, ContextRuleRecord>();
  let meta: { readonly schemaVersion?: string; readonly version?: string } = {};

  for (const baseSource of sources.extendedRuleRegistries ?? []) {
    meta = { ...meta, ...mergeRegistrySource(baseSource, ruleMap, findings, true) };
  }
  if (rules.registryPath !== undefined) {
    const local = sources.ruleRegistry ?? { path: rules.registryPath, missing: true };
    meta = { ...meta, ...mergeRegistrySource(local, ruleMap, findings, hasExtended) };
  }

  if (patchList.length > 0) applyRulePatches(ruleMap, patchList, findings);

  const records = [...ruleMap.values()];
  const reportPath = rules.registryPath ?? extendedList[extendedList.length - 1] ?? 'aiContext.rules';
  checkAliases(records, reportPath, findings);
  checkAnchors(records, sources, reportPath, findings);
  for (const verbatimId of rules.digest.verbatimIds) {
    if (!ruleMap.has(verbatimId)) {
      findings.push(errorFinding('rule-verbatim-unknown', reportPath, `Digest verbatimIds entry "${verbatimId}" is not a registered rule id.`));
    }
  }

  const schemaVersion = meta.schemaVersion ?? '1.0';
  const registry: ContextRuleRegistry = { schemaVersion, ...(meta.version === undefined ? {} : { version: meta.version }), rules: records };
  const failed = findings.some((finding) => finding.severity === 'error');
  return { registry: failed ? null : registry, findings };
}

function tierRank(tier: ContextRuleTier): number {
  return tier === 'MUST' ? 0 : 1;
}

/** Renders the deterministic L0 rule digest (symbols + cues + contract) for the configured scope. */
export function renderRuleDigest(sources: ContextSources, rules?: AiContextSettings['rules']): string {
  if (rules === undefined || !rules.digest.enabled) return '';
  if (rules.registryPath === undefined && (rules.extends?.length ?? 0) === 0 && (rules.patches?.length ?? 0) === 0) return '';
  const { registry } = evaluateRuleRegistry(sources, rules);
  if (registry === null) return '';

  const verbatim = new Set(rules.digest.verbatimIds);
  const selected = registry.rules
    .filter((rule) => rule.scope === rules.scope && !verbatim.has(rule.id))
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || a.id.localeCompare(b.id));
  if (selected.length === 0) return '';

  const registryDesc = rules.registryPath ? `(\`${rules.registryPath}\`)` : '(composed base + overlay registries)';
  const lines = [
    `## Rule digest (${rules.scope}; resolve before acting)`,
    '',
    `Symbols are obligations, not summaries. Before acting on any symbol, resolve its authoritative rule text from the registry ${registryDesc} and its module anchor, or run \`build-once-gov context rule resolve <ID>\` / \`build-once-agentic context rule resolve <ID>\`.`,
    'Unresolvable ID → stop and report; never guess.',
    '',
    ...selected.map((rule) => `- \`${rule.id}\` (${rule.tier}; cues: ${rule.cues.join(', ')}) — ${rule.title}`),
    '',
  ];
  return lines.join('\n');
}
