import type { LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig } from '../types/dependencyDepthPolicy.ts';
import type { ResolvedRuntimeEnginesPolicyConfig, RuntimeEnginesPolicyConfig } from '../types/runtimeEnginesPolicy.ts';
import type {
  DirectoryLandingReadmeExemption,
  LintDirectoryLandingReadmesConfig,
  LintSpaSrcTopologyConfig,
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintSpaSrcTopologyConfig,
} from '../types/structurePolicy.ts';

const dedupeStrings = (base: readonly string[], override?: readonly string[]): readonly string[] => {
  if (!override || override.length === 0) return base;
  return [...new Set([...base, ...override])];
};

const mergeExemptions = (
  base: readonly DirectoryLandingReadmeExemption[],
  override?: readonly DirectoryLandingReadmeExemption[],
): readonly DirectoryLandingReadmeExemption[] => {
  if (!override || override.length === 0) return base;
  const byPath = new Map(base.map((entry) => [entry.path, entry]));
  for (const entry of override) byPath.set(entry.path, entry);
  return [...byPath.values()];
};

/** Merges feature-first SPA src topology overrides (roots replace; allowlists union). */
export const mergeSpaSrcTopologyConfig = (
  base: ResolvedLintSpaSrcTopologyConfig,
  override?: LintSpaSrcTopologyConfig,
): ResolvedLintSpaSrcTopologyConfig => {
  if (!override) return base;

  return {
    mode: override.mode ?? base.mode,
    roots: override.roots ?? base.roots,
    allowedRootDirs: dedupeStrings(base.allowedRootDirs, override.allowedRootDirs),
    allowedRootFiles: dedupeStrings(base.allowedRootFiles, override.allowedRootFiles),
  };
};

/** Merges curated landing-README policy overrides (booleans toggle enabled; lists union). */
export const mergeDirectoryLandingReadmesConfig = (
  base: ResolvedLintDirectoryLandingReadmesConfig,
  override?: boolean | LintDirectoryLandingReadmesConfig,
): ResolvedLintDirectoryLandingReadmesConfig => {
  if (override === undefined) return base;
  if (typeof override === 'boolean') return { ...base, enabled: override };

  return {
    enabled: override.enabled ?? base.enabled,
    mode: override.mode ?? base.mode,
    includeDirs: dedupeStrings(base.includeDirs, override.includeDirs),
    excludeDirs: dedupeStrings(base.excludeDirs, override.excludeDirs),
    exemptions: mergeExemptions(base.exemptions, override.exemptions),
  };
};

/** Merges workspace dependency-depth overrides (scalars replace; excludePackages unions). */
export const mergeDependencyDepthConfig = (
  base: ResolvedLintDependencyDepthConfig,
  override?: LintDependencyDepthConfig,
): ResolvedLintDependencyDepthConfig => {
  if (!override) return base;
  const scope = override.scope ?? base.scope;

  return {
    mode: override.mode ?? base.mode,
    packagesDir: override.packagesDir ?? base.packagesDir,
    ...(scope !== undefined ? { scope } : {}),
    warnDepth: override.warnDepth ?? base.warnDepth,
    maxDepth: override.maxDepth ?? base.maxDepth,
    excludePackages: dedupeStrings(base.excludePackages, override.excludePackages),
  };
};

/** Merges 3-class `runtimeEngines` overrides (booleans toggle enabled; allowlists union). */
export const mergeRuntimeEnginesConfig = (
  base: ResolvedRuntimeEnginesPolicyConfig,
  override?: boolean | RuntimeEnginesPolicyConfig,
): ResolvedRuntimeEnginesPolicyConfig => {
  if (override === undefined) return base;
  if (typeof override === 'boolean') return { ...base, enabled: override };

  return {
    enabled: override.enabled ?? true,
    nativeAddonAllowlist: dedupeStrings(base.nativeAddonAllowlist, override.nativeAddonAllowlist),
    minNodeLtsMajor: override.minNodeLtsMajor ?? base.minNodeLtsMajor,
    minCliNodeRange: override.minCliNodeRange ?? base.minCliNodeRange,
    classAAllowEnginesPackages: dedupeStrings(base.classAAllowEnginesPackages, override.classAAllowEnginesPackages),
  };
};
