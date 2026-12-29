import { DEFAULT_CONTEXT_BUNDLE_CONFIG, DEFAULT_CONTEXT_DUPLICATES_CONFIG } from '../defaults/governanceDefaults.ts';
import type { AiContextInstallConfig, ResolvedAiContextInstallConfig } from '../types/contextRulesAndInstall.ts';
import type {
  AiContextBundleConfig,
  AiContextCoverageConfig,
  AiContextDuplicatesConfig,
  AiContextHooksConfig,
} from '../types/contextToolsAndVerify.ts';
import type { ResolvedGovernanceConfig } from '../types/resolved.ts';

/** Merges optional `aiContext.install` configuration overrides onto resolved defaults. */
export const mergeContextInstallConfig = (
  base: ResolvedAiContextInstallConfig | null,
  override?: AiContextInstallConfig,
): ResolvedAiContextInstallConfig | null => {
  if (!override) return base;
  const homeDir = override.homeDir ?? base?.homeDir;
  const workspaceDir = override.workspaceDir ?? base?.workspaceDir;

  return {
    ...(homeDir === undefined ? {} : { homeDir }),
    ...(workspaceDir === undefined ? {} : { workspaceDir }),
    requiredSources: [...(override.requiredSources ?? base?.requiredSources ?? [])],
    files: (override.files ?? base?.files ?? []).map((entry) => ({ ...entry })),
    directories: (override.directories ?? base?.directories ?? []).map((entry) => ({ ...entry })),
    pointers: (override.pointers ?? base?.pointers ?? []).map((entry) => ({ ...entry })),
    cleanupPaths: [...(override.cleanupPaths ?? base?.cleanupPaths ?? [])],
  };
};

/** Merges optional `bundle` settings; omitted fields use base values or documented defaults. */
export const mergeBundle = (
  base: ResolvedGovernanceConfig['aiContext']['bundle'],
  override?: AiContextBundleConfig,
): ResolvedGovernanceConfig['aiContext']['bundle'] => {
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
};

/** Merges optional `duplicates` settings; omitted fields use base values or documented defaults. */
export const mergeDuplicates = (
  base: ResolvedGovernanceConfig['aiContext']['duplicates'],
  override?: AiContextDuplicatesConfig,
): ResolvedGovernanceConfig['aiContext']['duplicates'] => {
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
};

/** Merges optional coverage settings; omitted fields use base values or documented defaults. */
export const mergeCoverage = (
  base: ResolvedGovernanceConfig['aiContext']['coverage'],
  override?: AiContextCoverageConfig,
): ResolvedGovernanceConfig['aiContext']['coverage'] => {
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
};

/** Merges optional hook validation settings; omitted fields use base values. */
export const mergeHooks = (
  base: ResolvedGovernanceConfig['aiContext']['hooks'],
  override?: AiContextHooksConfig,
): ResolvedGovernanceConfig['aiContext']['hooks'] => {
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
};
