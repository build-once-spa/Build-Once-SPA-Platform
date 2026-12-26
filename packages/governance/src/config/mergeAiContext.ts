import type { AiContextRulesConfig, GovernanceConfig, ResolvedGovernanceConfig } from './types.ts';

/** Merges the optional `rules` overlay onto resolved default rule-digest settings. */
function mergeRules(
  base: ResolvedGovernanceConfig['aiContext']['rules'],
  override?: AiContextRulesConfig,
): ResolvedGovernanceConfig['aiContext']['rules'] {
  if (!override) return base;
  const registryPath = override.registryPath ?? base.registryPath;
  const scope = override.scope ?? base.scope;
  const enabled = override.digest?.enabled ?? (override.registryPath !== undefined ? true : base.digest.enabled);
  const verbatimIds = override.digest?.verbatimIds ? [...override.digest.verbatimIds] : base.digest.verbatimIds;

  return {
    ...(registryPath === undefined ? {} : { registryPath }),
    scope,
    digest: { enabled, verbatimIds },
  };
}

/** Merges the optional `aiContext` overlay onto resolved defaults; an absent overlay leaves the baseline untouched. */
export function mergeAiContext(
  base: ResolvedGovernanceConfig['aiContext'],
  override?: GovernanceConfig['aiContext'],
): ResolvedGovernanceConfig['aiContext'] {
  if (!override) return base;

  const manifestPath = override.rfc?.manifestPath ?? base.rfc.manifestPath;
  const ref = override.rfc?.ref ?? base.rfc.ref;

  return {
    extends: override.extends ? [...override.extends] : base.extends,
    sourceDir: override.sourceDir ?? base.sourceDir,
    coreFile: override.coreFile ?? base.coreFile,
    modulesDir: override.modulesDir ?? base.modulesDir,
    environmentFile: override.environmentFile ?? base.environmentFile,
    targets: override.targets ? [...override.targets] : base.targets,
    budgets: {
      alwaysLoadedBytes: override.budgets?.alwaysLoadedBytes ?? base.budgets.alwaysLoadedBytes,
    },
    rfc: {
      ...(manifestPath === undefined ? {} : { manifestPath }),
      ...(ref === undefined ? {} : { ref }),
    },
    handoff: {
      path: override.handoff?.path ?? base.handoff.path,
      repos: override.handoff?.repos ?? base.handoff.repos,
      staleEnvDays: override.handoff?.staleEnvDays ?? base.handoff.staleEnvDays,
    },
    rules: mergeRules(base.rules, override.rules),
  };
}
