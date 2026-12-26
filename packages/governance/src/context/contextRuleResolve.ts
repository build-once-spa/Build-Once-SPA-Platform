import type { AiContextSettings } from './contextTypes.ts';
import type { ManifestLoader } from './contextPins.ts';
import { evaluateRuleRegistry } from './contextRules.ts';
import { loadContextSources } from './contextSource.ts';
import { loadRfcManifest } from '../rfc/rfcManifestLoader.ts';
import { resolveRfcRuleId } from '../rfc/rfcRuleLifecycle.ts';
import type { RfcRuleSpec } from '../rfc/rfcScoreTypes.ts';

/** Input for resolving one rule symbol from the registry or pinned RFC manifest. */
export interface ContextRuleResolveRequest {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly requestedId: string;
  readonly compact?: boolean;
  readonly loadManifest?: ManifestLoader;
}

/** Deterministic resolver outcome consumed by governance/agentic CLI controllers. */
export interface ContextRuleResolveOutcome {
  readonly ok: boolean;
  readonly statusCode: number;
  readonly exitCode: 0 | 1 | 2;
  readonly message: string;
  readonly rawText?: string;
  readonly data?: {
    readonly requestedId: string;
    readonly canonicalId: string;
    readonly source: 'registry' | 'manifest';
    readonly rule: unknown;
    readonly text: string;
    readonly warning?: string;
  };
}

function failure(statusCode: number, exitCode: 1 | 2, message: string): ContextRuleResolveOutcome {
  return { ok: false, statusCode, exitCode, message };
}

function success(
  requestedId: string,
  canonicalId: string,
  source: 'registry' | 'manifest',
  rule: unknown,
  text: string,
  warning: string | undefined,
  compact: boolean,
): ContextRuleResolveOutcome {
  const location = source === 'registry'
    ? `${(rule as { module: string }).module}#${(rule as { anchor: string }).anchor}`
    : 'pinned manifest';
  const alias = requestedId === canonicalId ? '' : ` -> ${canonicalId}`;
  const rawText = compact
    ? `RESOLVED ${requestedId}${alias} (${source}; ${location}) — ${(rule as { title: string }).title}`
    : `Resolved ${requestedId}${alias} (${source}; ${location})${warning ? `\nWarning: ${warning}` : ''}\n---\n${text}`;

  return {
    ok: true,
    statusCode: 200,
    exitCode: 0,
    message: `Resolved rule "${requestedId}"`,
    rawText,
    data: { requestedId, canonicalId, source, rule, text, ...(warning === undefined ? {} : { warning }) },
  };
}

function extractAnchoredText(moduleBody: string, anchor: string): string | null {
  const marker = `<!-- rule:${anchor} -->`;
  const start = moduleBody.indexOf(marker);
  if (start < 0) return null;

  const after = moduleBody.slice(start + marker.length);
  const next = after.search(/<!--\s*rule:/);
  const text = (next === -1 ? after : after.slice(0, next)).trim();
  return text.length === 0 ? null : text;
}

function resolveRegistryRule(input: ContextRuleResolveRequest): ContextRuleResolveOutcome {
  const rules = input.settings.rules;
  if (rules.registryPath === undefined && (rules.extends?.length ?? 0) === 0 && (rules.patches?.length ?? 0) === 0) {
    return failure(400, 2, 'No aiContext.rules.registryPath or extends configured; register a rule registry or resolve an RFC-* manifest id.');
  }

  const sources = loadContextSources(input.rootDir, input.settings);
  if (!sources) return failure(400, 2, 'No .ai/core.md found; cannot load the rule registry sources.');

  const evaluation = evaluateRuleRegistry(sources, rules);
  if (evaluation.registry === null) {
    const detail = evaluation.findings.map((finding) => `${finding.code} ${finding.path}: ${finding.message}`).join('; ');
    return failure(422, 1, `Rule registry invalid: ${detail}`);
  }

  const registry = evaluation.registry;
  const byId = registry.rules.find((rule) => rule.id === input.requestedId);
  const byAlias = byId === undefined
    ? registry.rules.find((rule) => (rule.aliases ?? []).includes(input.requestedId))
    : undefined;
  const record = byId ?? byAlias;
  if (record === undefined) return failure(404, 1, `Rule "${input.requestedId}" was not found in the registry.`);

  const mod = sources.modules.find((candidate) => candidate.name === record.module || `${candidate.name}.md` === record.module);
  if (mod === undefined) return failure(422, 1, `Rule "${record.id}" module "${record.module}" is missing.`);

  const text = extractAnchoredText(mod.body, record.anchor);
  if (text === null) return failure(422, 1, `Rule "${record.id}" anchor "${record.anchor}" has no resolvable text in "${mod.name}".`);

  const warning = byAlias === undefined
    ? undefined
    : `Rule alias "${input.requestedId}" resolves to canonical rule "${record.id}".`;
  return success(input.requestedId, record.id, 'registry', record, text, warning, Boolean(input.compact));
}

async function resolveManifestRule(input: ContextRuleResolveRequest): Promise<ContextRuleResolveOutcome> {
  const options = {
    rootDir: input.rootDir,
    rfcRef: input.settings.rfc.ref ?? input.rfcScoreRef,
    allowFloatingRef: true,
    warnOnly: true,
    ...(input.settings.rfc.manifestPath === undefined ? {} : { rfcSource: input.settings.rfc.manifestPath }),
  };

  const loaded = input.loadManifest === undefined ? await loadRfcManifest(options) : await input.loadManifest(options);
  const resolution = resolveRfcRuleId(loaded.manifest, input.requestedId);
  if (resolution === null) {
    return failure(404, 1, `RFC rule "${input.requestedId}" was not found in manifest ${loaded.manifest.version}.`);
  }

  const rule = loaded.manifest.rules.find((candidate) => candidate.id === resolution.canonicalId);
  if (rule === undefined) return failure(422, 1, `Resolved RFC rule "${resolution.canonicalId}" is missing from the manifest.`);

  const text = `${rule.title}\n\n${rule.rubric}\n\nWhy: ${rule.why}\nFix: ${rule.fixSuggestion}`;
  return success(input.requestedId, rule.id, 'manifest', rule as RfcRuleSpec, text, resolution.warning, Boolean(input.compact));
}

/** Resolves a registry symbol (id/alias) or `RFC-*` manifest rule to authoritative text with deterministic exit codes. */
export async function resolveContextRule(input: ContextRuleResolveRequest): Promise<ContextRuleResolveOutcome> {
  if (input.requestedId.startsWith('RFC-')) return resolveManifestRule(input);

  return resolveRegistryRule(input);
}
