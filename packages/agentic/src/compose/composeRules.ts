import type { AiContextSettings } from '@build-once-spa/governance/context';
import type { ContextSources } from '../context/types.ts';
import { resolveManifestEntries, resolveRegistryEntries } from './composeRuleResolvers.ts';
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
    const regOut = await resolveRegistryEntries({
      rootDir,
      settings,
      rfcScoreRef,
      sources: input.sources,
      sanitize,
      loadManifest: input.loadManifest,
    });
    if (!regOut.ok) return regOut;

    entries.push(...regOut.entries);
    registryRules = regOut.entries.length;
  }

  if (input.resolved.resolveRfcManifest) {
    const manOut = await resolveManifestEntries({
      rootDir,
      settings,
      rfcScoreRef,
      sanitize,
      loadManifest: input.loadManifest,
    });
    if (!manOut.ok) return manOut;

    entries.push(...manOut.entries);
    rfcActiveRules = manOut.activeCount;
    rfcAliases = manOut.aliasCount;
  }

  return { ok: true, entries, expectedCounts: { registryRules, rfcActiveRules, rfcAliases } };
};
