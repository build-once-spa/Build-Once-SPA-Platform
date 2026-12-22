import type { ContextModule, ContextSources } from '../context/index.ts';
import { matchesSimpleGlob } from '../router/policyResolver.ts';
import {
  CANONICAL_TASK_CLASSES,
  type AgenticTaskClass,
  type ContextProfileOverrides,
  type ContextProfileSpec,
  type EvaluatedContextProfile,
} from './profileTypes.ts';

/** Built-in RFC-007 §2 focused context profiles selecting only task-relevant L2 modules. */
export const DEFAULT_CONTEXT_PROFILES: Readonly<Record<AgenticTaskClass, ContextProfileSpec>> = {
  'read-only-audit': {
    taskClass: 'read-only-audit',
    description: 'Codebase inspection, RFC/security review, and root-cause triage.',
    moduleGlobs: ['communication-core', 'communication-evidence', 'workspace-rules', 'repo-map*'],
    includeEnvironment: false,
    maxActiveBytes: 24_576,
  },
  'docs-only': {
    taskClass: 'docs-only',
    description: 'RFCs, READMEs, runbooks, Mermaid diagrams, and link/hero audits.',
    moduleGlobs: ['docs-and-ux-copy', 'communication-evidence', 'docs*', 'oss-docs*'],
    includeEnvironment: false,
    maxActiveBytes: 24_576,
  },
  'code-and-unit-test': {
    taskClass: 'code-and-unit-test',
    description: 'Library/CLI implementation, strict TypeScript refactors, and unit/wire tests.',
    moduleGlobs: ['code-and-ts-style', 'engineering-baseline', 'workspace-rules', 'toolchain-verification', 'context-pack', 'style*'],
    includeEnvironment: false,
    maxActiveBytes: 32_768,
  },
  'ui-surface': {
    taskClass: 'ui-surface',
    description: 'Web Components, CSS tokens, responsive layouts, and headless visual verification.',
    moduleGlobs: ['ui-and-device-craft', 'engineering-baseline', 'ui*', 'web-components*'],
    includeEnvironment: false,
    maxActiveBytes: 32_768,
  },
  'cloud-iam-or-ci': {
    taskClass: 'cloud-iam-or-ci',
    description: 'IaC, hosting adapters, OIDC/WIF, and CI/CD workflow changes.',
    moduleGlobs: ['cloud-ci-and-delivery', 'engineering-baseline', 'execution-efficiency', 'toolchain-verification', 'cloud*'],
    includeEnvironment: true,
    maxActiveBytes: 32_768,
  },
  'release-or-incident': {
    taskClass: 'release-or-incident',
    description: 'Post-merge verification, rollback execution, ticket delivery sync, and post-mortems.',
    moduleGlobs: ['cloud-ci-and-delivery', 'communication-evidence', 'execution-efficiency', 'toolchain-verification'],
    includeEnvironment: true,
    maxActiveBytes: 32_768,
  },
};

function utf8Bytes(text: string): number {
  return Buffer.byteLength(text, 'utf8');
}

function moduleMatchesProfile(mod: ContextModule, globs: readonly string[]): boolean {
  return globs.some((pattern) => matchesSimpleGlob(mod.name, pattern));
}

/** Merges built-in defaults with optional per-task-class overrides. */
export function resolveContextProfileSpec(
  taskClass: AgenticTaskClass,
  overrides?: ContextProfileOverrides,
): ContextProfileSpec {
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
}

/** Selects task-relevant modules and computes exact byte and estimated-token metrics (`bytes/4`). */
export function evaluateContextProfile(
  taskClass: AgenticTaskClass,
  sources: ContextSources,
  l0Bytes: number,
  overrides?: ContextProfileOverrides,
): EvaluatedContextProfile {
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
}

/** Evaluates all six canonical RFC-007 §2 focused context profiles against the current `.ai/` sources. */
export function evaluateAllContextProfiles(
  sources: ContextSources,
  l0Bytes: number,
  overrides?: ContextProfileOverrides,
): readonly EvaluatedContextProfile[] {
  return CANONICAL_TASK_CLASSES.map((taskClass) =>
    evaluateContextProfile(taskClass, sources, l0Bytes, overrides),
  );
}

/** Formats evaluated focused context profiles as an aligned plain-text report. */
export function formatContextProfilesReport(profiles: readonly EvaluatedContextProfile[]): string {
  const header = 'Focused context profiles (RFC-007 §2; tokens are an estimate: bytes/4)';
  const rows = profiles.map((p) => {
    const totalMods = p.selectedModules.length + p.omittedModules.length;
    const status = p.withinBudget ? 'OK' : 'OVER BUDGET';
    const mods = `${p.selectedModules.length}/${totalMods} mods`;

    return `  ${p.taskClass.padEnd(20)} ${String(p.totalActiveBytes).padStart(7)} B  ~${String(p.estActiveTokens).padStart(5)} tok  ${mods.padEnd(10)} saved ~${p.savedTokensVsAll} tok  [${status}]`;
  });

  return [header, ...rows].join('\n');
}
