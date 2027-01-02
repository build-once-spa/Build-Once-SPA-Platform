import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import type * as TsModule from 'typescript';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { loadGovernanceConfig } from '#config/loader.ts';
import type { LintDependencyDepthConfig } from '#config/types/dependencyDepthPolicy.ts';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { analyzeWorkspaceDependencyDepth } from '#lint/dependencyDepthCheck.ts';
import { runPlacementChecks } from '#lint/placement/placementRunner.ts';
import { analyzeRepoTopology } from '../topoAnalyzer.ts';
import type { RepoGraphTopologyMetrics, RepoPlacementHits } from './repoMetricsModel.ts';

const classifyPlacementHits = (hits: readonly string[]): RepoPlacementHits => {
  let lifecycle = 0;
  let islands = 0;
  let gravity = 0;

  for (const hit of hits) {
    if (hit.includes('RFC-001-PLACEMENT-COHESION') || hit.includes('0 intra-package edges')) islands += 1;
    else if (hit.includes('gravity-drop candidate')) gravity += 1;
    else lifecycle += 1;
  }

  return {
    total: hits.length,
    lifecycle,
    islands,
    gravity,
  };
};

const resolveRepoPolicies = async (
  rootDir: string,
): Promise<{
  readonly placement: ResolvedLintPlacementConfig;
  readonly dependencyDepth: LintDependencyDepthConfig;
}> => {
  const fallbackPlacement: ResolvedLintPlacementConfig = {
    ...DEFAULT_PLACEMENT_CONFIG,
    mode: INVARIANT_RATCHET_MODE.WARN,
    checkDisconnectedIslands: true,
    checkLifecycleBoundaries: true,
    checkDependencyGravity: true,
  };

  try {
    const loaded = await loadGovernanceConfig(rootDir);
    const configuredPlacement = loaded.config.lint.placement;
    const placement: ResolvedLintPlacementConfig =
      configuredPlacement.mode === INVARIANT_RATCHET_MODE.OFF ? fallbackPlacement : configuredPlacement;
    return {
      placement,
      dependencyDepth: { ...loaded.config.lint.structure.dependencyDepth, mode: INVARIANT_RATCHET_MODE.WARN },
    };
  } catch {
    return { placement: fallbackPlacement, dependencyDepth: { mode: INVARIANT_RATCHET_MODE.WARN } };
  }
};

/** Captures workspace wave depths, module cycles, internal barrels, and `lint.placement` hits. */
export const collectRepoTopologyMetrics = async (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
  skipDirs: readonly string[],
): Promise<RepoGraphTopologyMetrics> => {
  const { placement, dependencyDepth } = await resolveRepoPolicies(rootDir);
  const depthReport = analyzeWorkspaceDependencyDepth(rootDir, dependencyDepth);
  const topoReport = analyzeRepoTopology(ts, { rootDir, targetSubdir: '.', skipDirs });
  const placementRes = runPlacementChecks(ts, rootDir, allTsFiles, placement);
  const placementHits = classifyPlacementHits([...placementRes.warnings, ...placementRes.violations]);

  const pkgCount = depthReport.packages.length;
  const totalDepth = depthReport.packages.reduce((sum, p) => sum + p.depth, 0);
  const avgWaveDepth = pkgCount === 0 ? 0 : Number((totalDepth / pkgCount).toFixed(2));
  const workspaceCycleCount = depthReport.cycles.length;
  const moduleCycleCount = topoReport.runtime.cycles.length;

  return {
    workspacePackageCount: pkgCount,
    maxWaveDepth: depthReport.maxDepth,
    avgWaveDepth,
    dependencyEdges: depthReport.internalEdges,
    cycleCount: workspaceCycleCount + moduleCycleCount,
    workspaceCycleCount,
    moduleCycleCount,
    internalBarrelCount: topoReport.undeclaredBarrelCount,
    placement: placementHits,
  };
};
