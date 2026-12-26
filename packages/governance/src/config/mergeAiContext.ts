import { mergeContextInstallConfig } from './contextInstallTypes.ts';
import { DEFAULT_CONTEXT_BUNDLE_CONFIG, DEFAULT_CONTEXT_DUPLICATES_CONFIG } from './contextToolsDefaults.ts';
import type { AiContextBundleConfig, AiContextDuplicatesConfig } from './contextToolsTypes.ts';
import type { AiContextCoverageConfig, AiContextHooksConfig } from './contextVerificationTypes.ts';
import type { AiContextRulesConfig, GovernanceConfig, ResolvedGovernanceConfig } from './types.ts';

/** Merges the optional `rules` overlay onto resolved default rule-digest settings. */
function mergeRules(
  base: ResolvedGovernanceConfig['aiContext']['rules'],
  override?: AiContextRulesConfig,
): ResolvedGovernanceConfig['aiContext']['rules'] {
  if (!override) return base;

  const extended = override.extends ? [...override.extends] : (base.extends ?? []);
  const registryPath = override.registryPath ?? base.registryPath;
  const patches = override.patches ? [...override.patches] : (base.patches ?? []);

  const scope = override.scope ?? base.scope;
  const hasRegistrySource = registryPath !== undefined || extended.length > 0 || patches.length > 0;
  const enabled = override.digest?.enabled ?? (hasRegistrySource ? true : base.digest.enabled);
  const verbatimIds = override.digest?.verbatimIds ? [...override.digest.verbatimIds] : base.digest.verbatimIds;

  return {
    ...(extended.length === 0 ? {} : { extends: extended }),
    ...(registryPath === undefined ? {} : { registryPath }),
    ...(patches.length === 0 ? {} : { patches }),
    scope,
    digest: { enabled, verbatimIds },
  };
}

/** Merges optional `bundle` settings; omitted fields use base values or documented defaults. */
function mergeBundle(
  base: ResolvedGovernanceConfig['aiContext']['bundle'],
  override?: AiContextBundleConfig,
): ResolvedGovernanceConfig['aiContext']['bundle'] {
  if (!override) return base;
  const sections = override.sections ?? base?.sections ?? [];

  return {
    output: override.output ?? base?.output ?? DEFAULT_CONTEXT_BUNDLE_CONFIG.output,
    header: override.header ?? base?.header ?? DEFAULT_CONTEXT_BUNDLE_CONFIG.header,
    title: override.title ?? base?.title ?? DEFAULT_CONTEXT_BUNDLE_CONFIG.title,
    sections: sections.map((section) => ({
      ...section,
      ...(section.extensions === undefined ? {} : { extensions: [...section.extensions] }),
    })),
  };
}

/** Merges optional `duplicates` settings; omitted fields use base values or documented defaults. */
function mergeDuplicates(
  base: ResolvedGovernanceConfig['aiContext']['duplicates'],
  override?: AiContextDuplicatesConfig,
): ResolvedGovernanceConfig['aiContext']['duplicates'] {
  if (!override) return base;
  const roots = override.roots ?? base?.roots ?? [];

  return {
    roots: [...roots],
    extensions: [...(override.extensions ?? base?.extensions ?? DEFAULT_CONTEXT_DUPLICATES_CONFIG.extensions)],
    minWords: override.minWords ?? base?.minWords ?? DEFAULT_CONTEXT_DUPLICATES_CONFIG.minWords,
    jaccardThreshold: override.jaccardThreshold ?? base?.jaccardThreshold ?? DEFAULT_CONTEXT_DUPLICATES_CONFIG.jaccardThreshold,
    ignorePairs: (override.ignorePairs ?? base?.ignorePairs ?? DEFAULT_CONTEXT_DUPLICATES_CONFIG.ignorePairs).map((pair) => ({
      a: pair.a,
      b: pair.b,
    })),
    followSymlinks: override.followSymlinks ?? base?.followSymlinks ?? DEFAULT_CONTEXT_DUPLICATES_CONFIG.followSymlinks,
  };
}

/** Merges optional coverage settings; omitted fields use base values or documented defaults. */
function mergeCoverage(
  base: ResolvedGovernanceConfig['aiContext']['coverage'],
  override?: AiContextCoverageConfig,
): ResolvedGovernanceConfig['aiContext']['coverage'] {
  if (!override) return base;
  const equivalencePath = override.equivalencePath ?? base?.equivalencePath;
  const tasks = override.tasks ?? base?.tasks;
  const provenance = override.provenance ?? base?.provenance;
  const externalRoot = provenance?.externalRoot;

  return {
    sourceDirs: [...override.sourceDirs],
    sourceExtensions: [...(override.sourceExtensions ?? base?.sourceExtensions ?? ['.md'])],
    archives: override.archives.map((archive) => ({ ...archive })),
    ...(equivalencePath === undefined ? {} : { equivalencePath }),
    ...(tasks === undefined ? {} : { tasks: { file: tasks.file, headingsFile: tasks.headingsFile } }),
    ...(provenance === undefined
      ? {}
      : {
          provenance: {
            file: provenance.file,
            externalPrefixes: [...(provenance.externalPrefixes ?? [])],
            ...(externalRoot === undefined ? {} : { externalRoot }),
          },
        }),
  };
}


/** Merges optional hook validation settings; omitted fields use base values. */
function mergeHooks(
  base: ResolvedGovernanceConfig['aiContext']['hooks'],
  override?: AiContextHooksConfig,
): ResolvedGovernanceConfig['aiContext']['hooks'] {
  if (!override) return base;
  const git = override.git === undefined ? base?.git ?? null : { hooksPath: override.git.hooksPath, files: [...override.git.files] };
  const agents = override.agents === undefined ? base?.agents ?? [] : override.agents.map((agent) => ({
    harness: agent.harness,
    specFile: agent.specFile,
    scriptRoot: agent.scriptRoot ?? '.',
    expectedNames: [...agent.expectedNames],
    ...(agent.requiredMatcher === undefined ? {} : { requiredMatcher: agent.requiredMatcher }),
    ...(agent.requiredType === undefined ? {} : { requiredType: agent.requiredType }),
    scriptPaths: { ...(agent.scriptPaths ?? {}) },
  }));

  return { git, agents };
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
    bundle: mergeBundle(base.bundle, override.bundle),
    duplicates: mergeDuplicates(base.duplicates, override.duplicates),
    coverage: mergeCoverage(base.coverage, override.coverage),
    hooks: mergeHooks(base.hooks, override.hooks),
    install: mergeContextInstallConfig(base.install, override.install),
  };
}
