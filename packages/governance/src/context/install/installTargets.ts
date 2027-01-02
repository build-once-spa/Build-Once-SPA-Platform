import { resolve } from 'node:path';
import type { ContextHarnessInstallTarget, ContextInstallRoots } from './types.ts';

/** Verified harness install matrix: global rule files + explicit workspace-only clients. */
export const CONTEXT_HARNESS_INSTALL_TARGETS: readonly ContextHarnessInstallTarget[] = [
  { harness: 'opencode', scope: 'global', path: '.config/opencode/AGENTS.md' },
  { harness: 'codex', scope: 'global', path: '.codex/AGENTS.md' },
  { harness: 'gemini', scope: 'global', path: '.gemini/GEMINI.md' },
  {
    harness: 'claude',
    scope: 'global',
    path: '.claude/CLAUDE.md',
    optionalDir: '.claude',
  },
  { harness: 'cursor', scope: 'workspace', path: '.cursor/rules/core.mdc' },
  { harness: 'copilot', scope: 'workspace', path: '.github/copilot-instructions.md' },
];

/** Portable installed registry target shared by resolver/CLI tooling. */
export const CONTEXT_REGISTRY_INSTALL_TARGET = {
  scope: 'global',
  path: '.config/ai-context/rules/registry.json',
} as const;

/** Resolves one harness target to an absolute path + optional-dir policy for the given roots. */
export const resolveHarnessInstallTarget = (
  harness: ContextHarnessInstallTarget['harness'],
  roots: ContextInstallRoots,
): { readonly path: string; readonly optionalDir?: string; readonly scope: 'global' | 'workspace' } => {
  const target = CONTEXT_HARNESS_INSTALL_TARGETS.find((item) => item.harness === harness);
  if (target === undefined) throw new Error(`Unknown context harness "${harness}".`);

  const base = target.scope === 'global' ? roots.homeDir : roots.workspaceDir;
  const path = resolve(base, target.path);
  if (target.optionalDir === undefined) return { path, scope: target.scope };

  return { path, optionalDir: resolve(roots.homeDir, target.optionalDir), scope: target.scope };
};

/** Resolves the portable registry install path under the supplied home directory. */
export const resolveRegistryInstallPath = (roots: ContextInstallRoots): string => {
  return resolve(roots.homeDir, CONTEXT_REGISTRY_INSTALL_TARGET.path);
};
