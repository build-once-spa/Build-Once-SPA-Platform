import { loadRfcManifest } from '#rfc/rfcManifestLoader.ts';
import type { RfcManifest } from '#rfc/types/score.ts';
import {
  CANONICAL_BASE_MODULES,
  renderCompiledModuleMarkdown,
  resolveBaseModuleForRule,
  resolveCuesForRule,
} from '../compileBaseContextDefaults.ts';
import { pinFromManifest, type ManifestLoader } from '../contextPins.ts';
import type {
  AiContextSettings,
  ContextFinding,
  ContextRuleRecord,
  ContextRuleRegistry,
  ContextRuleRegistrySource,
  ContextRuleTier,
  ContextSources,
  RfcPin,
} from '../types.ts';

/** Result of resolving live manifest rules for zero-lag `context sync`. */
export interface LiveManifestSyncOutcome {
  readonly pin: RfcPin;
  readonly sourceMode: 'local' | 'remote' | 'fallback';
  readonly manifest: RfcManifest;
  readonly registry: ContextRuleRegistry | null;
  readonly sources: ContextSources;
  readonly diagnostics: readonly ContextFinding[];
}

const toRuleTier = (tier: string): ContextRuleTier => (tier === 'MUST' ? 'MUST' : 'SHOULD');

/** Compiles an `RfcManifest` into a `ContextRuleRegistry` for zero-lag L0 rule digest rendering. */
export const compileRuleRegistryFromManifest = (manifest: RfcManifest): ContextRuleRegistry => {
  const rules: ContextRuleRecord[] = manifest.rules
    .filter((rule) => rule.lifecycle !== 'deprecated')
    .map((rule) => {
      const tier = toRuleTier(rule.tier);
      return {
        id: rule.id,
        scope: 'global' as const,
        tier,
        title: rule.title,
        cues: resolveCuesForRule(rule.rfc, tier),
        module: resolveBaseModuleForRule(rule.rfc),
        anchor: rule.id,
        ...(rule.examplesRef ? { examplesRef: rule.examplesRef } : {}),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  return { schemaVersion: '1.0', version: manifest.version, rules };
};

/** Verifies every active non-deprecated `RFC-*` rule in `manifest` exists in `registry`. */
export const findMissingManifestRfcRules = (
  manifest: RfcManifest,
  registry: ContextRuleRegistry | null,
  reportPath: string,
): ContextFinding[] => {
  const activeIds = manifest.rules
    .filter((rule) => rule.lifecycle !== 'deprecated' && rule.id.startsWith('RFC-'))
    .map((rule) => rule.id);
  if (activeIds.length === 0) return [];

  const registeredIds = new Set((registry?.rules ?? []).map((rule) => rule.id));
  const missing = activeIds.filter((id) => !registeredIds.has(id));
  if (missing.length === 0) return [];
  return [{
    code: 'rule-manifest-missing',
    severity: 'error',
    path: reportPath,
    message: `Compiled/merged rule registry is missing ${missing.length} active RFC rule(s): ${missing.join(', ')}.`,
  }];
};

/**
 * Resolves pinned `rfc.ref` (or explicit `fromManifest`) rules directly for `context sync`.
 * Fails closed on stale offline fallback unless `allowOfflineFallback: true` is explicitly passed.
 */
export const resolveLiveManifestForSync = async (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly sources: ContextSources;
  readonly fromManifest?: string;
  readonly loadManifest?: ManifestLoader;
  readonly allowOfflineFallback?: boolean;
}): Promise<LiveManifestSyncOutcome> => {
  const ref = input.settings.rfc.ref ?? input.rfcScoreRef;
  const loader = input.loadManifest ?? loadRfcManifest;
  const explicitSource = input.fromManifest ?? input.settings.rfc.manifestPath;

  const loaded = await loader({
    rootDir: input.rootDir,
    rfcRef: ref,
    allowFloatingRef: true,
    warnOnly: true,
    ...(explicitSource === undefined ? {} : { rfcSource: explicitSource }),
  });

  const diagnostics: ContextFinding[] = [];
  if (loaded.sourceMode === 'fallback') {
    const fallbackPin = { manifestVersion: loaded.manifest.version, rfcs: pinFromManifest(loaded.manifest, loaded.manifest.version).rfcs };
    if (loaded.manifest.version !== ref) {
      diagnostics.push({
        code: 'pin-stale',
        severity: input.allowOfflineFallback === true ? 'warning' : 'error',
        path: input.settings.sourceDir,
        message: `Live manifest sync offline fallback: pinned rfcRef "${ref}" fell back to "${loaded.manifest.version}"; refusing silent pin forgery.`,
      });
    }
    return {
      pin: fallbackPin,
      sourceMode: 'fallback',
      manifest: loaded.manifest,
      registry: null,
      sources: input.sources,
      diagnostics,
    };
  }

  const pin = pinFromManifest(loaded.manifest, ref);
  const registry = compileRuleRegistryFromManifest(loaded.manifest);
  const overlayEntry: ContextRuleRegistrySource = {
    path: loaded.source,
    raw: JSON.stringify(registry),
  };

  const existingExtended = input.sources.extendedRuleRegistries ?? [];
  const existingModuleNames = new Set(input.sources.modules.map((m) => m.name));
  const extraModules = CANONICAL_BASE_MODULES
    .filter((meta) => !existingModuleNames.has(meta.name))
    .map((meta) => {
      const modRules = registry.rules.filter((r) => r.module === meta.name);
      return modRules.length > 0
        ? {
          name: meta.name,
          description: meta.description,
          body: renderCompiledModuleMarkdown(meta, modRules),
        }
        : null;
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const nextSources: ContextSources = {
    ...input.sources,
    modules: [...input.sources.modules, ...extraModules],
    extendedRuleRegistries: [overlayEntry, ...existingExtended],
  };

  return {
    pin,
    sourceMode: loaded.sourceMode,
    manifest: loaded.manifest,
    registry,
    sources: nextSources,
    diagnostics,
  };
};
