import path from 'node:path';
import { loadRfcManifest } from '#rfc/rfcManifestLoader.ts';
import { resolveRfcRuleId } from '#rfc/rfcRuleLifecycle.ts';
import { resolveRuleExamples } from '#rfc/score/rfcExamplesResolver.ts';
import type { RfcFetchLike } from '#rfc/types/score.ts';
import type { ManifestLoader } from '../contextPins.ts';
import { loadContextSources } from '../contextSource.ts';
import type { AiContextSettings } from '../types.ts';
import {
  buildRuleResolveFailure,
  buildRuleResolveSuccess,
  extractAnchoredRuleText,
  type ContextRuleResolveOutcome,
} from './contextRuleResolveFormat.ts';
import { evaluateRuleRegistry } from './contextRules.ts';

export type { ContextRuleResolveOutcome };

/** Input for resolving one rule symbol from the registry or pinned RFC manifest. */
export interface ContextRuleResolveRequest {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly requestedId: string;
  readonly compact?: boolean;
  readonly examples?: boolean;
  readonly loadManifest?: ManifestLoader;
  readonly fetchImpl?: RfcFetchLike;
}

const resolveRegistryRule = async (input: ContextRuleResolveRequest): Promise<ContextRuleResolveOutcome> => {
  const rules = input.settings.rules;
  if (rules.registryPath === undefined && (rules.extends?.length ?? 0) === 0 && (rules.patches?.length ?? 0) === 0) {
    return buildRuleResolveFailure(400, 2, 'No aiContext.rules.registryPath or extends configured; register a rule registry or resolve an RFC-* manifest id.');
  }

  const sources = loadContextSources(input.rootDir, input.settings);
  if (!sources) return buildRuleResolveFailure(400, 2, 'No .ai/core.md found; cannot load the rule registry sources.');

  const evaluation = evaluateRuleRegistry(sources, rules);
  if (evaluation.registry === null) {
    const detail = evaluation.findings.map((finding) => `${finding.code} ${finding.path}: ${finding.message}`).join('; ');
    return buildRuleResolveFailure(422, 1, `Rule registry invalid: ${detail}`);
  }

  const registry = evaluation.registry;
  const byId = registry.rules.find((rule) => rule.id === input.requestedId);
  const byAlias = byId === undefined
    ? registry.rules.find((rule) => (rule.aliases ?? []).includes(input.requestedId))
    : undefined;
  const record = byId ?? byAlias;
  if (record === undefined) return buildRuleResolveFailure(404, 1, `Rule "${input.requestedId}" was not found in the registry.`);

  const mod = sources.modules.find((candidate) => candidate.name === record.module || `${candidate.name}.md` === record.module);
  if (mod === undefined) return buildRuleResolveFailure(422, 1, `Rule "${record.id}" module "${record.module}" is missing.`);

  const text = extractAnchoredRuleText(mod.body, record.anchor);
  if (text === null) return buildRuleResolveFailure(422, 1, `Rule "${record.id}" anchor "${record.anchor}" has no resolvable text in "${mod.name}".`);

  const warning = byAlias === undefined
    ? undefined
    : `Rule alias "${input.requestedId}" resolves to canonical rule "${record.id}".`;
  const manifestSource = input.settings.rfc.manifestPath === undefined
    ? undefined
    : path.resolve(input.rootDir, input.settings.rfc.manifestPath);
  const examples = input.examples
    ? await resolveRuleExamples(record.examplesRef, record.id, {
        rootDir: input.rootDir,
        rfcRef: input.settings.rfc.ref ?? input.rfcScoreRef,
        ...(manifestSource === undefined ? {} : { manifestSource }),
        ...(input.fetchImpl === undefined ? {} : { fetchImpl: input.fetchImpl }),
      })
    : undefined;

  return buildRuleResolveSuccess(
    input.requestedId,
    record.id,
    'registry',
    `${record.module}#${record.anchor}`,
    record,
    text,
    warning,
    Boolean(input.compact),
    examples,
  );
};

const resolveManifestRule = async (input: ContextRuleResolveRequest): Promise<ContextRuleResolveOutcome> => {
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
    return buildRuleResolveFailure(404, 1, `RFC rule "${input.requestedId}" was not found in manifest ${loaded.manifest.version}.`);
  }

  const rule = loaded.manifest.rules.find((candidate) => candidate.id === resolution.canonicalId);
  if (rule === undefined) return buildRuleResolveFailure(422, 1, `Resolved RFC rule "${resolution.canonicalId}" is missing from the manifest.`);

  const examplesRef = rule.examplesRef?.trim();
  const examplesLine = examplesRef ? `\nExamples: ${examplesRef}` : '';
  const text = `${rule.title}\n\n${rule.rubric}\n\nWhy: ${rule.why}\nFix: ${rule.fixSuggestion}${examplesLine}`;

  const examples = input.examples
    ? await resolveRuleExamples(rule.examplesRef, rule.id, {
        rootDir: input.rootDir,
        manifestSource: loaded.source,
        manifestSourceMode: loaded.sourceMode,
        rfcRef: input.settings.rfc.ref ?? input.rfcScoreRef,
        ...(input.fetchImpl === undefined ? {} : { fetchImpl: input.fetchImpl }),
      })
    : undefined;
  return buildRuleResolveSuccess(
    input.requestedId,
    rule.id,
    'manifest',
    'pinned manifest',
    rule,
    text,
    resolution.warning,
    Boolean(input.compact),
    examples,
  );
};

/** Resolves a registry symbol (id/alias) or `RFC-*` manifest rule to authoritative text with deterministic exit codes. */
export const resolveContextRule = async (input: ContextRuleResolveRequest): Promise<ContextRuleResolveOutcome> => {
  if (input.requestedId.startsWith('RFC-')) return resolveManifestRule(input);

  return resolveRegistryRule(input);
};
