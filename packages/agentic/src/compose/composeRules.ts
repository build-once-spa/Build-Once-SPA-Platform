import { loadRfcManifest } from '@build-once-spa/governance/rfc';
import { evaluateRuleRegistry, resolveContextRule, type AiContextSettings } from '@build-once-spa/governance/context';
import type { ContextSources } from '../context/types.ts';
import type {
  ComposeContextInput,
  ComposeResolvedRuleEntry,
  ResolvedAiContextComposeConfig,
} from './types.ts';

/** Expected resolution counts computed from the loaded registry and RFC manifest. */
export interface ComposeResolutionOutcome {
  readonly ok: true;
  readonly entries: readonly ComposeResolvedRuleEntry[];
  readonly expectedCounts: {
    readonly registryRules: number;
    readonly rfcActiveRules: number;
    readonly rfcAliases: number;
  };
}

const extractStackedAnchorText = (sources: ContextSources, moduleName: string, anchor: string): string | null => {
  const mod = sources.modules.find((m) => m.name === moduleName || `${m.name}.md` === moduleName);
  if (!mod) return null;
  const marker = `<!-- rule:${anchor} -->`;
  const start = mod.body.indexOf(marker);
  if (start < 0) return null;

  let rest = mod.body.slice(start + marker.length).replace(/^(?:\s*<!--\s*rule:[^>]+-->)+/, '').trimStart();
  const next = rest.search(/<!--\s*rule:/);
  if (next >= 0) rest = rest.slice(0, next);
  const cleaned = rest.trim();
  return cleaned.length === 0 ? null : cleaned;
};

const resolveRegistryEntries = async (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly sources: ContextSources;
  readonly sanitize: (text: string) => string;
  readonly loadManifest?: ComposeContextInput['loadManifest'];
}): Promise<{ readonly ok: true; readonly entries: readonly ComposeResolvedRuleEntry[] } | { readonly ok: false; readonly message: string }> => {
  const evalRes = evaluateRuleRegistry(input.sources, input.settings.rules);
  if (evalRes.registry === null || evalRes.findings.some((f) => f.severity === 'error')) {
    return { ok: false, message: `Rule registry invalid: ${evalRes.findings.map((f) => f.message).join('; ')}` };
  }

  const targetRules = evalRes.registry.rules
    .filter((r) => r.scope === 'global' || r.scope === 'workspace')
    .sort((a, b) => a.scope.localeCompare(b.scope) || a.id.localeCompare(b.id));

  const entries: ComposeResolvedRuleEntry[] = [];
  for (const rule of targetRules) {
    const outcome = await resolveContextRule({ rootDir: input.rootDir, settings: input.settings, rfcScoreRef: input.rfcScoreRef, requestedId: rule.id, ...(input.loadManifest ? { loadManifest: input.loadManifest } : {}) });
    const fallbackText = !outcome.ok ? extractStackedAnchorText(input.sources, rule.module, rule.anchor) : null;
    if ((!outcome.ok || !outcome.data) && fallbackText === null) return { ok: false, message: `Failed to resolve registry rule ${rule.id}: ${outcome.message}` };

    const text = outcome.ok && outcome.data ? outcome.data.text : (fallbackText ?? '');
    const canonicalId = outcome.ok && outcome.data ? outcome.data.canonicalId : rule.id;
    const warning = outcome.ok && outcome.data ? outcome.data.warning : undefined;
    entries.push({
      id: rule.id, canonicalId, source: 'registry', kind: 'registry-rule', scope: rule.scope, tier: rule.tier,
      title: rule.title, text: input.sanitize(text), location: `${rule.module}#${rule.anchor}`, ...(warning ? { warning } : {}),
    });
  }
  return { ok: true, entries };
};

const resolveManifestEntries = async (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly sanitize: (text: string) => string;
  readonly loadManifest?: ComposeContextInput['loadManifest'];
}): Promise<{ readonly ok: true; readonly entries: readonly ComposeResolvedRuleEntry[]; readonly activeCount: number; readonly aliasCount: number } | { readonly ok: false; readonly message: string }> => {
  const manifestLoader = input.loadManifest ?? loadRfcManifest;
  const loadedManifest = await manifestLoader({
    rootDir: input.rootDir, rfcRef: input.settings.rfc.ref ?? input.rfcScoreRef, allowFloatingRef: true, warnOnly: true,
    ...(input.settings.rfc.manifestPath === undefined ? {} : { rfcSource: input.settings.rfc.manifestPath }),
  });

  const pinnedLoader = async (): Promise<typeof loadedManifest> => loadedManifest;
  const active = loadedManifest.manifest.rules.filter((r) => (r.lifecycle ?? 'active') === 'active').sort((a, b) => a.id.localeCompare(b.id));
  const aliases = [...(loadedManifest.manifest.ruleAliases ?? [])].sort((a, b) => a.id.localeCompare(b.id));
  const entries: ComposeResolvedRuleEntry[] = [];

  for (const rule of active) {
    const out = await resolveContextRule({ rootDir: input.rootDir, settings: input.settings, rfcScoreRef: input.rfcScoreRef, requestedId: rule.id, loadManifest: pinnedLoader });
    if (!out.ok || !out.data) return { ok: false, message: `Failed to resolve RFC rule ${rule.id}: ${out.message}` };
    entries.push({
      id: rule.id, canonicalId: out.data.canonicalId, source: 'manifest', kind: 'rfc-active', tier: rule.tier,
      title: rule.title, text: input.sanitize(out.data.text), location: `manifest:${loadedManifest.manifest.version}`,
      ...(out.data.warning ? { warning: out.data.warning } : {}),
    });
  }

  for (const alias of aliases) {
    const out = await resolveContextRule({ rootDir: input.rootDir, settings: input.settings, rfcScoreRef: input.rfcScoreRef, requestedId: alias.id, loadManifest: pinnedLoader });
    if (!out.ok || !out.data) return { ok: false, message: `Failed to resolve RFC alias ${alias.id}: ${out.message}` };
    entries.push({
      id: alias.id, canonicalId: out.data.canonicalId, source: 'manifest', kind: 'rfc-alias',
      title: out.data.rule.title, text: input.sanitize(out.data.text), location: `manifest:${loadedManifest.manifest.version}`,
      ...(out.data.warning ? { warning: out.data.warning } : {}),
    });
  }

  return { ok: true, entries, activeCount: active.length, aliasCount: aliases.length };
};

/** Resolves all active registry rules (`global`+`workspace`) and RFC manifest rules + aliases in-process. */
export const resolveComposeRulesInProcess = async (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly sources: ContextSources | null;
  readonly resolved: ResolvedAiContextComposeConfig;
  readonly sanitize: (text: string) => string;
  readonly loadManifest?: ComposeContextInput['loadManifest'];
}): Promise<ComposeResolutionOutcome | { readonly ok: false; readonly message: string }> => {
  const entries: ComposeResolvedRuleEntry[] = [];
  let registryRules = 0;
  let rfcActiveRules = 0;
  let rfcAliases = 0;

  const { settings, rootDir, rfcScoreRef, sanitize } = input;
  const hasReg = Boolean(settings.rules.registryPath || settings.rules.extends?.length || settings.rules.patches?.length);
  if (input.resolved.resolveRegistryRules && input.sources && hasReg) {
    const regOut = await resolveRegistryEntries({ rootDir, settings, rfcScoreRef, sources: input.sources, sanitize, loadManifest: input.loadManifest });
    if (!regOut.ok) return regOut;
    entries.push(...regOut.entries);
    registryRules = regOut.entries.length;
  }

  if (input.resolved.resolveRfcManifest) {
    const manOut = await resolveManifestEntries({ rootDir, settings, rfcScoreRef, sanitize, loadManifest: input.loadManifest });
    if (!manOut.ok) return manOut;
    entries.push(...manOut.entries);
    rfcActiveRules = manOut.activeCount;
    rfcAliases = manOut.aliasCount;
  }

  return { ok: true, entries, expectedCounts: { registryRules, rfcActiveRules, rfcAliases } };
};
