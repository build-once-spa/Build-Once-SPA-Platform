import type { AiContextRulesConfig } from '../types/contextRulesAndInstall.ts';
import type { GovernanceConfig } from '../types/governance.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';
import {
  mergeBundle,
  mergeContextInstallConfig,
  mergeCoverage,
  mergeDuplicates,
  mergeHooks,
} from './mergeAiContextTools.ts';

const mergeRules = (
  base: ResolvedGovernanceConfig['aiContext']['rules'],
  override?: AiContextRulesConfig,
): ResolvedGovernanceConfig['aiContext']['rules'] => {
  if (!override) return base;

  const extended = override.extends ? [...override.extends] : (base.extends ?? []);
  const registryPath = override.registryPath ?? base.registryPath;
  const patches = override.patches ? [...override.patches] : (base.patches ?? []);

  const scope = override.scope ?? base.scope;
  const hasRegistrySource = registryPath !== undefined || extended.length > 0 || patches.length > 0;
  const enabled = override.digest?.enabled ?? (hasRegistrySource ? true : base.digest.enabled);
  const verbatimIds = override.digest?.verbatimIds ? [...override.digest.verbatimIds] : base.digest.verbatimIds;
  const format = override.digest?.format ?? base.digest.format;
  const mustOnlyIds = override.digest?.mustOnlyIds ?? base.digest.mustOnlyIds;

  return {
    ...(extended.length === 0 ? {} : { extends: extended }),
    ...(registryPath === undefined ? {} : { registryPath }),
    ...(patches.length === 0 ? {} : { patches }),
    scope,
    digest: {
      enabled,
      verbatimIds,
      ...(format === undefined ? {} : { format }),
      ...(mustOnlyIds === undefined ? {} : { mustOnlyIds }),
    },
  };
};

/** Merges the optional `aiContext` overlay onto resolved defaults; an absent overlay leaves the baseline untouched. */
export const mergeAiContext = (
  base: ResolvedGovernanceConfig['aiContext'],
  override?: GovernanceConfig['aiContext'],
): ResolvedGovernanceConfig['aiContext'] => {
  if (!override) return base;

  const manifestPath = override.rfc?.manifestPath ?? base.rfc.manifestPath;
  const ref = override.rfc?.ref ?? base.rfc.ref;
  const liveManifestSync = override.rfc?.liveManifestSync ?? base.rfc.liveManifestSync;

  const dedupeInheritedCore = override.dedupeInheritedCore ?? base.dedupeInheritedCore;

  return {
    extends: override.extends ? [...override.extends] : base.extends,
    ...(dedupeInheritedCore === undefined ? {} : { dedupeInheritedCore }),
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
      ...(liveManifestSync === undefined ? {} : { liveManifestSync }),
    },
    handoff: {
      path: override.handoff?.path ?? base.handoff.path,
      repos: override.handoff?.repos ?? base.handoff.repos,
      staleEnvDays: override.handoff?.staleEnvDays ?? base.handoff.staleEnvDays,
    },
    rules: mergeRules(base.rules, override.rules),
    bundle: mergeBundle(base.bundle, override.bundle),
    duplicates: mergeDuplicates(base.duplicates, override.duplicates),
    coverage: mergeCoverage(base.coverage, override.coverage),
    hooks: mergeHooks(base.hooks, override.hooks),
    install: mergeContextInstallConfig(base.install, override.install),
  };
};
