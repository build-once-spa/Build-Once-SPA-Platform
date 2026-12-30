import { collectRepoExtendedEnv } from './repoExtendedEnv.ts';
import { collectLintExtended, type LintRunnerFn } from './repoExtendedLint.ts';
import type {
  RepoBundleSpaceMetrics,
  RepoExtendedMetrics,
  TimedCommandResult,
} from './repoMetricsModel.ts';

/** Collects additive extended metrics (lint/escape-hatches, DX scripts, TV budgets, test health, AI context). */
export const collectRepoExtendedMetrics = async (
  absRoot: string,
  allTsFiles: readonly string[],
  bundleSpace: RepoBundleSpaceMetrics,
  commands: readonly TimedCommandResult[],
  lintRunner?: LintRunnerFn,
): Promise<RepoExtendedMetrics> => {
  const env = collectRepoExtendedEnv(absRoot, allTsFiles, bundleSpace, commands);
  return {
    ...env,
    lint: await collectLintExtended(absRoot, allTsFiles, lintRunner),
  };
};
