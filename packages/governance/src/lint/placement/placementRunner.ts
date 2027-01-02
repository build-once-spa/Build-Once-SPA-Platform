import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import type * as TsModule from 'typescript';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { checkDependencyGravity } from './dependencyGravityCheck.ts';
import { checkDisconnectedIslands } from './disconnectedIslandCheck.ts';
import { checkGenericBuckets } from './genericBucketCheck.ts';
import { checkLifecycleBoundaries } from './lifecycleEnvCheck.ts';
import { discoverPlacementPackages } from './packageDiscovery.ts';
import { checkSkillDomainAffinity } from './skillDomainAffinityCheck.ts';
import type { PlacementCheckResult } from './types.ts';

/** Runs all enabled deterministic placement checks (`lifecycle`, `islands`, `gravity`, `genericBuckets`, `skillDomainAffinity`) under `lint.placement`. */
export const runPlacementChecks = (ts: typeof TsModule, rootDir: string, allTsFiles: readonly string[], policy: ResolvedLintPlacementConfig): PlacementCheckResult => {
  if (policy.mode === INVARIANT_RATCHET_MODE.OFF) return { warnings: [], violations: [] };
  const packages = discoverPlacementPackages(rootDir, policy);
  const results = [
    checkLifecycleBoundaries(ts, rootDir, allTsFiles, policy, packages),
    checkDisconnectedIslands(ts, rootDir, allTsFiles, policy, packages),
    checkDependencyGravity(ts, rootDir, allTsFiles, policy, packages),
    checkGenericBuckets(rootDir, policy, packages),
    checkSkillDomainAffinity(rootDir, policy, packages),
  ];
  return { warnings: results.flatMap((r) => r.warnings), violations: results.flatMap((r) => r.violations) };
};
