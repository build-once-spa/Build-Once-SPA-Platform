import type { ContextModule, ContextSources } from '../context/types.ts';
import { matchesSimpleGlob } from '../router/policyResolver.ts';
import { CANONICAL_TASK_CLASSES, DEFAULT_CONTEXT_PROFILES } from './constants.ts';
import type {
  AgenticTaskClass,
  ContextProfileOverrides,
  ContextProfileSpec,
  EvaluatedContextProfile,
} from './types.ts';

export { DEFAULT_CONTEXT_PROFILES };

const utf8Bytes = (text: string): number => {
  return Buffer.byteLength(text, 'utf8');
};

const moduleMatchesProfile = (mod: ContextModule, globs: readonly string[]): boolean => {
  return globs.some((pattern) => matchesSimpleGlob(mod.name, pattern));
};

/** Merges built-in defaults with optional per-task-class overrides. */
export const resolveContextProfileSpec = (
  taskClass: AgenticTaskClass,
  overrides?: ContextProfileOverrides,
): ContextProfileSpec => {
  const base = DEFAULT_CONTEXT_PROFILES[taskClass];
  const overlay = overrides?.[taskClass];
  if (!overlay) return base;

  return {
    taskClass,
    description: overlay.description ?? base.description,
    moduleGlobs: overlay.moduleGlobs ?? base.moduleGlobs,
    includeEnvironment: overlay.includeEnvironment ?? base.includeEnvironment,
    maxActiveBytes: overlay.maxActiveBytes ?? base.maxActiveBytes,
  };
};

/** Selects task-relevant modules and computes exact byte and estimated-token metrics (`bytes/4`). */
export const evaluateContextProfile = (
  taskClass: AgenticTaskClass,
  sources: ContextSources,
  l0Bytes: number,
  overrides?: ContextProfileOverrides,
): EvaluatedContextProfile => {
  const spec = resolveContextProfileSpec(taskClass, overrides);
  const selectedModules: string[] = [];
  const omittedModules: string[] = [];
  let selectedModuleBytes = 0;
  let omittedModuleBytes = 0;

  for (const mod of sources.modules) {
    const size = utf8Bytes(mod.body);
    if (moduleMatchesProfile(mod, spec.moduleGlobs)) {
      selectedModules.push(mod.name);
      selectedModuleBytes += size;
    } else {
      omittedModules.push(mod.name);
      omittedModuleBytes += size;
    }
  }

  const fullEnvBytes = sources.environment.reduce((sum, fact) => sum + utf8Bytes(fact.text), 0);
  const environmentBytes = spec.includeEnvironment ? fullEnvBytes : 0;
  const totalActiveBytes = l0Bytes + selectedModuleBytes + environmentBytes;
  const fullDumpBytes = l0Bytes + selectedModuleBytes + omittedModuleBytes + fullEnvBytes;
  const savedBytesVsAll = Math.max(0, fullDumpBytes - totalActiveBytes);

  return {
    taskClass,
    l0Bytes,
    selectedModules,
    omittedModules,
    selectedModuleBytes,
    omittedModuleBytes,
    environmentBytes,
    totalActiveBytes,
    estActiveTokens: Math.ceil(totalActiveBytes / 4),
    savedBytesVsAll,
    savedTokensVsAll: Math.ceil(savedBytesVsAll / 4),
    maxActiveBytes: spec.maxActiveBytes,
    withinBudget: totalActiveBytes <= spec.maxActiveBytes,
  };
};

/** Evaluates all six canonical RFC-007 §2 focused context profiles against the current `.ai/` sources. */
export const evaluateAllContextProfiles = (
  sources: ContextSources,
  l0Bytes: number,
  overrides?: ContextProfileOverrides,
): readonly EvaluatedContextProfile[] => {
  return CANONICAL_TASK_CLASSES.map((taskClass) =>
    evaluateContextProfile(taskClass, sources, l0Bytes, overrides),
  );
};

/** Formats evaluated focused context profiles as an aligned plain-text report. */
export const formatContextProfilesReport = (profiles: readonly EvaluatedContextProfile[]): string => {
  const header = 'Focused context profiles (RFC-007 §2; tokens are an estimate: bytes/4)';
  const rows = profiles.map((p) => {
    const totalMods = p.selectedModules.length + p.omittedModules.length;
    const status = p.withinBudget ? 'OK' : 'OVER BUDGET';
    const mods = `${p.selectedModules.length}/${totalMods} mods`;

    return `  ${p.taskClass.padEnd(20)} ${String(p.totalActiveBytes).padStart(7)} B  ~${String(p.estActiveTokens).padStart(5)} tok  ${mods.padEnd(10)} saved ~${p.savedTokensVsAll} tok  [${status}]`;
  });

  return [header, ...rows].join('\n');
};
