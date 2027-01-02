import type { VisualEvidenceSurfaceConfig } from '#config/types/changesetPolicy.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { matchesGlobPatterns } from '#rfc/rfcRuleEvaluator.ts';
import { scanWorkspacePackages, type WorkspacePackageManifest } from './workspacePackageScanner.ts';

interface TransitiveSurfaceImpactInput {
  readonly rootDir: string;
  readonly changedPaths: readonly string[];
  readonly policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'];
}

interface TransitiveSurfaceImpactReport {
  readonly directlyChangedPackages: readonly string[];
  readonly transitivelyImpactedPackages: readonly string[];
  readonly affectedSurfaces: readonly VisualEvidenceSurfaceConfig[];
  readonly visualEvidenceRequired: boolean;
}

const normalizeRelPath = (filePath: string): string => filePath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

const buildReverseDependencyGraph = (packages: readonly WorkspacePackageManifest[]): Map<string, Set<string>> => {
  const knownNames = new Set(packages.map((p) => p.name));
  const reverse = new Map<string, Set<string>>();

  for (const pkg of packages) {
    if (!reverse.has(pkg.name)) reverse.set(pkg.name, new Set());
    for (const dep of pkg.dependencies) {
      if (!knownNames.has(dep)) continue;
      const dependents = reverse.get(dep) ?? new Set<string>();
      dependents.add(pkg.name);
      reverse.set(dep, dependents);
    }
  }
  return reverse;
};

const mapChangedPathsToPackages = (
  changedPaths: readonly string[],
  packages: readonly WorkspacePackageManifest[],
): string[] => {
  const matched = new Set<string>();
  for (const rawPath of changedPaths) {
    const rel = normalizeRelPath(rawPath);
    for (const pkg of packages) {
      if (rel === pkg.dir || rel.startsWith(`${pkg.dir}/`)) matched.add(pkg.name);
    }
  }
  return [...matched].sort();
};

const computeTransitiveDependents = (
  directPackages: readonly string[],
  reverseGraph: ReadonlyMap<string, ReadonlySet<string>>,
): string[] => {
  const directSet = new Set(directPackages);
  const visited = new Set(directPackages);
  const queue = [...directPackages];
  const transitive = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    for (const dependent of reverseGraph.get(current) ?? []) {
      if (!directSet.has(dependent)) transitive.add(dependent);
      if (!visited.has(dependent)) {
        visited.add(dependent);
        queue.push(dependent);
      }
    }
  }
  return [...transitive].sort();
};

/** Resolves directly changed packages, transitive dependents, and impacted UI surfaces. */
export const resolveTransitiveSurfaceImpact = (input: TransitiveSurfaceImpactInput): TransitiveSurfaceImpactReport => {
  const packages = scanWorkspacePackages(input.rootDir);
  const directlyChangedPackages = mapChangedPathsToPackages(input.changedPaths, packages);
  const transitivelyImpactedPackages = computeTransitiveDependents(directlyChangedPackages, buildReverseDependencyGraph(packages));
  const allImpactedPackages = new Set([...directlyChangedPackages, ...transitivelyImpactedPackages]);

  const sharedTouched =
    input.policy.sharedUiGlobs.length > 0 &&
    input.changedPaths.some((p) => matchesGlobPatterns(p, input.policy.sharedUiGlobs, input.policy.excludeGlobs));

  const affectedSurfaces = sharedTouched
    ? input.policy.surfaces
    : input.policy.surfaces.filter((surface) =>
      input.changedPaths.some((p) => matchesGlobPatterns(p, surface.globs, input.policy.excludeGlobs)) ||
      (surface.packages ?? []).some((pkg) => allImpactedPackages.has(pkg)),
    );

  const directUiGlobs = [...input.policy.uiGlobs, ...input.policy.sharedUiGlobs, ...input.policy.uiWorkflowGlobs];
  const directUiMatch = input.changedPaths.some((p) => matchesGlobPatterns(p, directUiGlobs, input.policy.excludeGlobs));

  return {
    directlyChangedPackages,
    transitivelyImpactedPackages,
    affectedSurfaces,
    visualEvidenceRequired: affectedSurfaces.length > 0 || directUiMatch,
  };
};
