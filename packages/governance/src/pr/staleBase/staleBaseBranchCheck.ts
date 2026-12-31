import { execFileSync } from 'node:child_process';
import type { ChangesetFinding, GitRunner, StaleBaseBranchMetrics } from '#changeset/types.ts';
import type { ResolvedChangesetPolicyConfig } from '#config/types/resolvedPolicies.ts';

/** Options for probing local git branch staleness and merge-conflict risk against a base ref. */
export interface ProbeLocalBaseFreshnessOptions {
  readonly cwd: string;
  readonly baseRef?: string;
  readonly headRef?: string;
  readonly now?: Date;
  readonly runGit?: GitRunner;
}

import { STALE_BASE_DEFAULT_REFS, STALE_BASE_FINDING_CODE, STALE_BASE_MODE } from '#config/defaults/staleBaseDefaults.ts';

/** Derived enforcement mode union for `STALE_BASE_BRANCH`. */
export type StaleBaseMode = (typeof STALE_BASE_MODE)[keyof typeof STALE_BASE_MODE];

/** Resolved policy thresholds for `STALE_BASE_BRANCH`. */
export type ResolvedStaleBaseBranchPolicy = ResolvedChangesetPolicyConfig['staleBaseBranch'];

/** Default thresholds for `STALE_BASE_BRANCH` (fail-closed error mode). */
export const DEFAULT_STALE_BASE_BRANCH_POLICY: ResolvedStaleBaseBranchPolicy = /*#__PURE__*/ Object.freeze({
  enabled: true,
  mode: STALE_BASE_MODE.ERROR,
  maxCommitsBehind: 15,
  maxMergeBaseAgeHours: 72,
  failOnConflict: true,
});

const defaultGitRunner: GitRunner = (args, cwd) =>
  execFileSync('git', [...args], { cwd, encoding: 'utf8' });

const extractConflictingFiles = (output: string): readonly string[] => {
  const files = new Set<string>();
  for (const line of output.split('\n')) {
    const conflictMatch = /^CONFLICT \([^)]+\):\s*(?:Merge conflict in\s+)?(.+)$/.exec(line.trim());
    if (conflictMatch?.[1]) files.add(conflictMatch[1].trim());
  }
  return [...files];
};

const formatReasons = (
  metrics: StaleBaseBranchMetrics,
  policy: ResolvedStaleBaseBranchPolicy,
): readonly string[] => {
  const reasons: string[] = [];

  if (policy.failOnConflict && metrics.hasConflict) {
    const files = metrics.conflictingFiles ?? [];
    const suffix = files.length > 0 ? ` (${files.slice(0, 5).join(', ')})` : '';
    reasons.push(`merge conflicts detected against ${metrics.baseRef}${suffix}`);
  }

  if (metrics.commitsBehind > policy.maxCommitsBehind) {
    reasons.push(`${metrics.commitsBehind} commits behind ${metrics.baseRef} (max ${policy.maxCommitsBehind})`);
  }

  if (metrics.mergeBaseAgeHours !== undefined && metrics.mergeBaseAgeHours > policy.maxMergeBaseAgeHours) {
    const rounded = Math.round(metrics.mergeBaseAgeHours);
    reasons.push(`merge-base is ${rounded}h old (max ${policy.maxMergeBaseAgeHours}h)`);
  }

  return reasons;
};

/** Evaluates branch freshness and conflict risk against `baseRef`, failing closed with an actionable rebase prompt. */
export const evaluateStaleBaseBranch = (
  metrics: StaleBaseBranchMetrics | undefined,
  policy: ResolvedStaleBaseBranchPolicy = DEFAULT_STALE_BASE_BRANCH_POLICY,
): ChangesetFinding | null => {
  if (!policy.enabled || !metrics) return null;

  const reasons = formatReasons(metrics, policy);
  if (reasons.length === 0) return null;

  return {
    code: STALE_BASE_FINDING_CODE,
    severity: policy.mode,
    message: `${STALE_BASE_FINDING_CODE}: ${reasons.join('; ')}. Rebase onto ${metrics.baseRef} (\`git fetch origin && git rebase ${metrics.baseRef}\`) before merging.`,
  };
};

const readMergeBaseAgeHours = (
  runGit: GitRunner,
  cwd: string,
  baseRef: string,
  headRef: string,
  nowMs: number,
): number | undefined => {
  const mergeBaseSha = runGit(['merge-base', baseRef, headRef], cwd).trim();
  if (!mergeBaseSha) return undefined;

  const epochRaw = runGit(['show', '-s', '--format=%ct', mergeBaseSha], cwd).trim();
  const epochSec = Number.parseInt(epochRaw, 10);
  if (!Number.isFinite(epochSec) || epochSec <= 0) return undefined;

  return Math.max(0, (nowMs - epochSec * 1000) / (1000 * 60 * 60));
};

/** Probes local git history (`rev-list`, `merge-base`, `merge-tree`) for branch staleness and conflict risk. */
export const probeLocalBaseFreshness = (
  options: ProbeLocalBaseFreshnessOptions,
): StaleBaseBranchMetrics => {
  const runGit = options.runGit ?? defaultGitRunner;
  const baseRef = options.baseRef ?? STALE_BASE_DEFAULT_REFS.BASE;
  const headRef = options.headRef ?? STALE_BASE_DEFAULT_REFS.HEAD;
  const nowMs = (options.now ?? new Date()).getTime();

  const behindRaw = runGit(['rev-list', '--count', `${headRef}..${baseRef}`], options.cwd).trim();
  const commitsBehind = Number.parseInt(behindRaw, 10) || 0;
  const mergeBaseAgeHours = readMergeBaseAgeHours(runGit, options.cwd, baseRef, headRef, nowMs);

  let hasConflict = false;
  let conflictingFiles: readonly string[] = [];

  try {
    runGit(['merge-tree', '--write-tree', baseRef, headRef], options.cwd);
  } catch (error: unknown) {
    hasConflict = true;
    const stdout = typeof error === 'object' && error !== null && 'stdout' in error ? String(error.stdout ?? '') : '';
    const message = error instanceof Error ? error.message : String(error);
    conflictingFiles = extractConflictingFiles(`${stdout}\n${message}`);
  }

  return {
    baseRef,
    headRef,
    commitsBehind,
    ...(mergeBaseAgeHours === undefined ? {} : { mergeBaseAgeHours }),
    hasConflict,
    ...(conflictingFiles.length > 0 ? { conflictingFiles } : {}),
  };
};
