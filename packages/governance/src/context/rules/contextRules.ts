import type {
  AiContextSettings,
  ContextFinding,
  ContextRuleRecord,
  ContextRuleRegistry,
  ContextRuleRegistryEvaluation,
  ContextRuleTier,
  ContextSources,
} from '../types.ts';
import {
  checkRuleAliases,
  checkRuleAnchors,
  errorFinding,
  mergeRegistrySource,
} from './contextRuleChecks.ts';
import { applyRulePatches } from './contextRuleMerge.ts';
import { renderCueIndexDigest } from './contextRuleDigestFormat.ts';

/** Evaluates base + local rule registries and consumer patches against context sources. */
export const evaluateRuleRegistry = (
  sources: ContextSources,
  rules?: AiContextSettings['rules'],
): ContextRuleRegistryEvaluation => {
  if (rules === undefined) return { registry: null, findings: [] };
  const extendedList = rules.extends ?? [];
  const patchList = rules.patches ?? [];
  const hasExtended = extendedList.length > 0 || (sources.extendedRuleRegistries?.length ?? 0) > 0;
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
  checkRuleAliases(records, reportPath, findings);
  checkRuleAnchors(records, sources, reportPath, findings);
  for (const verbatimId of rules.digest.verbatimIds) {
    if (!ruleMap.has(verbatimId)) {
      findings.push(errorFinding('rule-verbatim-unknown', reportPath, `Digest verbatimIds entry "${verbatimId}" is not a registered rule id.`));
    }
  }

  const schemaVersion = meta.schemaVersion ?? '1.0';
  const registry: ContextRuleRegistry = {
    schemaVersion,
    ...(meta.version === undefined ? {} : { version: meta.version }),
    rules: records,
  };
  const failed = findings.some((finding) => finding.severity === 'error');
  return { registry: failed ? null : registry, findings };
};

const tierRank = (tier: ContextRuleTier): number => {
  return tier === 'MUST' ? 0 : 1;
};

/** Renders the deterministic L0 rule digest (symbols + cues + contract) for the configured scope. */
export const renderRuleDigest = (sources: ContextSources, rules?: AiContextSettings['rules']): string => {
  if (rules === undefined || !rules.digest.enabled) return '';
  if (rules.registryPath === undefined && (rules.extends?.length ?? 0) === 0 && (rules.patches?.length ?? 0) === 0 && (sources.extendedRuleRegistries?.length ?? 0) === 0) return '';
  const { registry } = evaluateRuleRegistry(sources, rules);
  if (registry === null) return '';

  const verbatim = new Set(rules.digest.verbatimIds);
  const selected = registry.rules
    .filter((rule) => rule.scope === rules.scope && !verbatim.has(rule.id))
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || a.id.localeCompare(b.id));
  if (selected.length === 0) return '';

  const registryDesc = rules.registryPath ? `(\`${rules.registryPath}\`)` : '(composed base + overlay registries)';
  if (rules.digest.format === 'cue-index') {
    return renderCueIndexDigest(selected, rules.scope, registryDesc, {
      ...(rules.digest.mustOnlyIds === undefined ? {} : { mustOnlyIds: rules.digest.mustOnlyIds }),
    });
  }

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
};
