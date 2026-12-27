import type {
  DirectoryLandingReadmeExemption,
  LintDirectoryLandingReadmesConfig,
  LintSpaSrcTopologyConfig,
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintSpaSrcTopologyConfig,
} from '../types/index.ts';

function dedupeStrings(base: readonly string[], override?: readonly string[]): readonly string[] {
  if (!override || override.length === 0) return base;
  return [...new Set([...base, ...override])];
}

function mergeExemptions(
  base: readonly DirectoryLandingReadmeExemption[],
  override?: readonly DirectoryLandingReadmeExemption[],
): readonly DirectoryLandingReadmeExemption[] {
  if (!override || override.length === 0) return base;
  const byPath = new Map(base.map((entry) => [entry.path, entry]));
  for (const entry of override) byPath.set(entry.path, entry);
  return [...byPath.values()];
}

/** Merges feature-first SPA src topology overrides (roots replace; allowlists union). */
export function mergeSpaSrcTopologyConfig(
  base: ResolvedLintSpaSrcTopologyConfig,
  override?: LintSpaSrcTopologyConfig,
): ResolvedLintSpaSrcTopologyConfig {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    roots: override.roots ?? base.roots,
    allowedRootDirs: dedupeStrings(base.allowedRootDirs, override.allowedRootDirs),
    allowedRootFiles: dedupeStrings(base.allowedRootFiles, override.allowedRootFiles),
  };
}

/** Merges curated landing-README policy overrides (booleans toggle enabled; lists union). */
export function mergeDirectoryLandingReadmesConfig(
  base: ResolvedLintDirectoryLandingReadmesConfig,
  override?: boolean | LintDirectoryLandingReadmesConfig,
): ResolvedLintDirectoryLandingReadmesConfig {
  if (override === undefined) return base;
  if (typeof override === 'boolean') return { ...base, enabled: override };

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    includeDirs: dedupeStrings(base.includeDirs, override.includeDirs),
    excludeDirs: dedupeStrings(base.excludeDirs, override.excludeDirs),
    exemptions: mergeExemptions(base.exemptions, override.exemptions),
  };
}
