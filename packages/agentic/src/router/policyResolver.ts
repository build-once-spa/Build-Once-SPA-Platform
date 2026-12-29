import {
  DEFAULT_AGENT_TARGETS,
  DEFAULT_ROUTING_POLICY,
  normalizeFreedomFloor,
} from './defaultTargets.ts';
import type {
  AgentTargetSpec,
  RoutingPolicy,
  RoutingPolicyOverride,
  TaskProfile,
} from './types.ts';

/** Fully resolved policy parameters after applying matching repository/path/task/role overrides. */
export interface EffectiveRoutingPolicy {
  readonly targets: readonly AgentTargetSpec[];
  readonly minFreedom: number;
  readonly failoverThresholdPct: number;
  readonly maxPaygUsdPerMtok: number;
  readonly costWeight: number;
  readonly capabilityWeight: number;
  readonly freedomWeight: number;
  readonly preferredTargetIds: ReadonlySet<string>;
  readonly disabledTargetIds: ReadonlySet<string>;
  readonly allowCopilotPrivateRepo: boolean;
}

/** Evaluates a simple POSIX-style glob (`**`, `*`, `?`) against a forward-slash file path. */
export const matchesSimpleGlob = (filePath: string, pattern: string): boolean => {
  const normalizedPath = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  const normalizedPattern = pattern.replace(/\\/g, '/').replace(/^\.\//, '');
  const escaped = normalizedPattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, ':::DOUBLE_STAR:::')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/:::DOUBLE_STAR:::/g, '.*');

  return new RegExp(`^${escaped}$`).test(normalizedPath);
};

const overrideMatchesTask = (override: RoutingPolicyOverride, task: TaskProfile): boolean => {
  const { match } = override;
  if (match.repo && match.repo.toLowerCase() !== (task.repo ?? '').toLowerCase()) return false;
  if (match.taskClass && match.taskClass.toLowerCase() !== (task.taskClass ?? '').toLowerCase()) return false;
  if (match.roleTier && match.roleTier !== task.roleTier) return false;

  if (match.pathGlobs && match.pathGlobs.length > 0) {
    if (!task.filePath) return false;
    const matched = match.pathGlobs.some((glob) => matchesSimpleGlob(task.filePath ?? '', glob));
    if (!matched) return false;
  }

  return true;
};

/** Merges base `RoutingPolicy` defaults with any matching `overrides[]` for a given `TaskProfile`. */
export const resolveEffectivePolicy = (
  policy: RoutingPolicy | undefined,
  task: TaskProfile,
): EffectiveRoutingPolicy => {
  let minFreedom = normalizeFreedomFloor(policy?.defaultMinFreedom, normalizeFreedomFloor(DEFAULT_ROUTING_POLICY.defaultMinFreedom));
  let costWeight = policy?.costWeight ?? DEFAULT_ROUTING_POLICY.costWeight;
  let capabilityWeight = policy?.capabilityWeight ?? DEFAULT_ROUTING_POLICY.capabilityWeight;
  let freedomWeight = policy?.freedomWeight ?? DEFAULT_ROUTING_POLICY.freedomWeight;
  let allowCopilotPrivateRepo = policy?.allowCopilotPrivateRepo ?? DEFAULT_ROUTING_POLICY.allowCopilotPrivateRepo;

  const preferredTargetIds = new Set<string>();
  const disabledTargetIds = new Set<string>();

  for (const override of policy?.overrides ?? []) {
    if (!overrideMatchesTask(override, task)) continue;
    if (override.minFreedom !== undefined) minFreedom = normalizeFreedomFloor(override.minFreedom, minFreedom);
    if (override.costWeight !== undefined) costWeight = override.costWeight;
    if (override.capabilityWeight !== undefined) capabilityWeight = override.capabilityWeight;

    if (override.freedomWeight !== undefined) freedomWeight = override.freedomWeight;
    if (override.allowCopilotPrivateRepo !== undefined) allowCopilotPrivateRepo = override.allowCopilotPrivateRepo;
    for (const id of override.preferredTargetIds ?? []) preferredTargetIds.add(id);
    for (const id of override.disabledTargetIds ?? []) disabledTargetIds.add(id);
  }

  if (task.minFreedom !== undefined) {
    minFreedom = normalizeFreedomFloor(task.minFreedom, minFreedom);
  }

  return {
    targets: policy?.targets ?? DEFAULT_AGENT_TARGETS,
    minFreedom,
    failoverThresholdPct: policy?.failoverThresholdPct ?? DEFAULT_ROUTING_POLICY.failoverThresholdPct,
    maxPaygUsdPerMtok: policy?.maxPaygUsdPerMtok ?? DEFAULT_ROUTING_POLICY.maxPaygUsdPerMtok,
    costWeight,
    capabilityWeight,
    freedomWeight,
    preferredTargetIds,
    disabledTargetIds,
    allowCopilotPrivateRepo,
  };
};
