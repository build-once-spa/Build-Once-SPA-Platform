import { DEFAULT_DEPENDENCY_DEPTH_CONFIG } from '#config/defaults/lintDefaults.ts';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { mergeDependencyDepthConfig } from '#config/merge/mergeStructurePolicies.ts';
import type { LintDependencyDepthConfig, ResolvedLintDependencyDepthConfig } from '#config/types/dependencyDepthPolicy.ts';
import { computeCriticalPath, findDependencyCycles, readWorkspacePackageNodes } from './dependencyDepth/dependencyDepthGraph.ts';

/** Per-package topological wave depth and coupling metrics inside a workspace. */
export interface WorkspacePackageDepthMetric {
  readonly name: string;
  readonly dir: string;
  readonly depth: number;
  readonly fanIn: number;
  readonly fanOut: number;
  readonly dependencies: readonly string[];
  readonly excluded: boolean;
}

/** Aggregate workspace dependency-depth analysis and policy findings (`#447`). */
export interface WorkspaceDependencyDepthReport {
  readonly packages: readonly WorkspacePackageDepthMetric[];
  readonly internalEdges: number;
  readonly waveCount: number;
  readonly maxDepth: number;
  readonly maxIncludedDepth: number;
  readonly criticalPath: readonly string[];
  readonly cycles: readonly string[];
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
}

/** Minimal lint-check outcome emitted by `checkWorkspaceDependencyDepth`. */
export interface WorkspaceDependencyDepthCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
}

const evaluateFindings = (
  policy: ResolvedLintDependencyDepthConfig,
  packages: readonly WorkspacePackageDepthMetric[],
  cycles: readonly string[],
): { warnings: string[]; violations: string[] } => {
  const warnings: string[] = [];
  const violations: string[] = [];
  if (policy.mode === RULE_MODE.OFF) return { warnings, violations };

  for (const cycle of cycles) {
    const msg = `Workspace dependency cycle detected: ${cycle} (RFC-001-DEPENDENCY-DEPTH)`;
    (policy.mode === RULE_MODE.ERROR ? violations : warnings).push(msg);
  }

  for (const pkg of packages) {
    if (pkg.excluded || pkg.depth === 0) continue;
    if (policy.mode === RULE_MODE.WARN && pkg.depth > policy.warnDepth) {
      warnings.push(`${pkg.name} (${pkg.dir}): dependency wave depth ${pkg.depth} exceeds warnDepth ${policy.warnDepth} (RFC-001-DEPENDENCY-DEPTH)`);
    } else if (policy.mode === RULE_MODE.ERROR && pkg.depth > policy.maxDepth) {
      violations.push(`${pkg.name} (${pkg.dir}): dependency wave depth ${pkg.depth} exceeds maxDepth ${policy.maxDepth} (RFC-001-DEPENDENCY-DEPTH)`);
    } else if (policy.mode === RULE_MODE.ERROR && pkg.depth > policy.warnDepth) {
      warnings.push(`${pkg.name} (${pkg.dir}): dependency wave depth ${pkg.depth} exceeds warnDepth ${policy.warnDepth} (RFC-001-DEPENDENCY-DEPTH)`);
    }
  }
  return { warnings, violations };
};

/** Computes topological wave depths, coupling fan-in/fan-out, critical path, cycles, and findings (`#447`). */
export const analyzeWorkspaceDependencyDepth = (
  rootDir: string,
  config: LintDependencyDepthConfig = {},
): WorkspaceDependencyDepthReport => {
  const policy = mergeDependencyDepthConfig(DEFAULT_DEPENDENCY_DEPTH_CONFIG, config);
  const rawNodes = readWorkspacePackageNodes(rootDir, policy);
  const knownNames = new Set(rawNodes.map((n) => n.name));
  const excludeSet = new Set(policy.excludePackages);

  const depsByPkg = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const node of rawNodes) {
    const internal = node.rawDeps.filter((d) => d !== node.name && knownNames.has(d)).sort();
    depsByPkg.set(node.name, internal);
    inDegree.set(node.name, internal.length);
    for (const dep of internal) dependents.set(dep, [...(dependents.get(dep) ?? []), node.name]);
  }

  const depthByPkg = new Map<string, number>();
  const waves: string[][] = [];
  let current = rawNodes.filter((n) => (inDegree.get(n.name) ?? 0) === 0).map((n) => n.name).sort();

  while (current.length > 0) {
    waves.push(current);
    const next: string[] = [];

    for (const name of current) {
      depthByPkg.set(name, waves.length);
      for (const consumer of dependents.get(name) ?? []) {
        const rem = (inDegree.get(consumer) ?? 1) - 1;
        inDegree.set(consumer, rem);
        if (rem === 0) next.push(consumer);
      }
    }

    current = next.sort();
  }

  const unresolved = new Set(rawNodes.map((n) => n.name).filter((n) => !depthByPkg.has(n)));
  const cycles = unresolved.size > 0 ? findDependencyCycles(depsByPkg, unresolved) : [];

  const packages: WorkspacePackageDepthMetric[] = rawNodes.map((n) => ({
    name: n.name,
    dir: n.dir,
    depth: depthByPkg.get(n.name) ?? 0,
    fanIn: dependents.get(n.name)?.length ?? 0,
    fanOut: depsByPkg.get(n.name)?.length ?? 0,
    dependencies: depsByPkg.get(n.name) ?? [],
    excluded: excludeSet.has(n.name),
  }));
  const { warnings, violations } = evaluateFindings(policy, packages, cycles);

  return {
    packages,
    internalEdges: packages.reduce((sum, p) => sum + p.fanOut, 0),
    waveCount: waves.length,
    maxDepth: Math.max(0, ...packages.map((p) => p.depth)),
    maxIncludedDepth: Math.max(0, ...packages.filter((p) => !p.excluded).map((p) => p.depth)),
    criticalPath: computeCriticalPath(waves, depsByPkg, excludeSet),
    cycles,
    warnings,
    violations,
  };
};

/** Evaluates configured workspace dependency-depth policy; returns empty arrays when `mode === 'off'`. */
export const checkWorkspaceDependencyDepth = (
  rootDir: string,
  policy: ResolvedLintDependencyDepthConfig,
): WorkspaceDependencyDepthCheckResult => {
  if (policy.mode === RULE_MODE.OFF) return { warnings: [], violations: [] };
  const report = analyzeWorkspaceDependencyDepth(rootDir, policy);
  return { warnings: report.warnings, violations: report.violations };
};
