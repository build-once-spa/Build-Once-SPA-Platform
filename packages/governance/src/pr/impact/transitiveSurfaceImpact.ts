import fs from 'node:fs';
import path from 'node:path';
import type { VisualEvidenceSurfaceConfig } from '#config/types/changesetPolicy.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { matchesGlobPatterns } from '#rfc/rfcRuleEvaluator.ts';

interface WorkspacePackageManifest {
  readonly name: string;
  readonly dir: string;
  readonly dependencies: readonly string[];
}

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

const WORKSPACE_ROOT_DIRS = ['packages', 'apps'] as const;
const DEP_SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'] as const;
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const normalizeRelPath = (filePath: string): string => filePath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

const collectPackageDeps = (manifest: Record<string, unknown>): readonly string[] => {
  const deps = new Set<string>();
  for (const section of DEP_SECTIONS) {
    const block = manifest[section];
    if (!isRecord(block)) continue;
    for (const depName of Object.keys(block)) deps.add(depName);
  }
  return [...deps];
};

const scanWorkspacePackages = (rootDir: string): WorkspacePackageManifest[] => {
  const manifests: WorkspacePackageManifest[] = [];
  for (const groupDir of WORKSPACE_ROOT_DIRS) {
    const absGroup = path.join(rootDir, groupDir);
    if (!fs.existsSync(absGroup)) continue;

    for (const entry of fs.readdirSync(absGroup, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgJsonPath = path.join(absGroup, entry.name, 'package.json');
      if (!fs.existsSync(pkgJsonPath)) continue;
      try {
        const parsed: unknown = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
        if (!isRecord(parsed)) continue;
        const pkgName = parsed['name'];
        if (typeof pkgName !== 'string' || pkgName.trim().length === 0) continue;
        manifests.push({ name: pkgName.trim(), dir: `${groupDir}/${entry.name}`, dependencies: collectPackageDeps(parsed) });
      } catch { continue; }
    }
  }
  return manifests.sort((a, b) => a.name.localeCompare(b.name));
};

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
