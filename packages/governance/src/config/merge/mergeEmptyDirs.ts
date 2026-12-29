import type { LintEmptyDirsConfig, ResolvedLintEmptyDirsConfig } from '../types/lintPolicy.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] => {
  if (!override) return base;
  return [...new Set([...base, ...override])];
};

/** Merges empty-directory lint configuration overrides against resolved defaults. */
export const mergeEmptyDirsConfig = (
  base: ResolvedLintEmptyDirsConfig,
  override?: LintEmptyDirsConfig,
): ResolvedLintEmptyDirsConfig => {
  if (!override) return base;

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    excludeDirs: dedupeStrings(base.excludeDirs, override.excludeDirs),
    allowlist: dedupeStrings(base.allowlist, override.allowlist),
  };
};
