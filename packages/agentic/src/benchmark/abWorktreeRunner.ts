import { createHash } from 'node:crypto';
import path from 'node:path';
import { DEFAULT_CONTEXT_PROFILES } from '../profiles/constants.ts';
import { DEFAULT_TOOL_FLOOR_PROFILES } from '../toolFloor/defaultProfiles.ts';
import type {
  AbArmOutcome,
  AbArmSpec,
  AbFrozenControlPack,
  AbOrderingMode,
  AbStudyArtifact,
  AbTrialOrder,
  AbTrialRecord,
  AbTrialTask,
  AbWorktreeStudyOptions,
} from './abStudyContract.ts';

const DEFAULT_SEED = 42;
const SHA_PATTERN = /^[0-9a-f]{7,40}$/i;

const assertValidArmSpec = (spec: AbArmSpec, expectedArm: 'T0' | 'T1'): void => {
  if (spec.arm !== expectedArm) {
    throw new Error(`AB_INVALID_ARM: expected ${expectedArm}, got ${spec.arm}`);
  }
  if (!SHA_PATTERN.test(spec.commitSha)) {
    throw new Error(`AB_UNPINNED_SHA: ${expectedArm} commitSha must be a 7-40 hex SHA`);
  }
};

const resolveTrialOrder = (mode: AbOrderingMode, pairIndex: number, prngState: number): readonly [AbTrialOrder, number] => {
  if (mode === 'fixed') {
    return ['T0-first', prngState] as const;
  }
  if (mode === 'interleaved') {
    return [pairIndex % 2 === 0 ? 'T0-first' : 'T1-first', prngState] as const;
  }
  const next = (Math.imul(prngState, 1664525) + 1013904223) >>> 0;
  return [next / 4294967296 < 0.5 ? 'T0-first' : 'T1-first', next] as const;
};

/** Freezes an identical context profile, tool floor, and prompt hash across T0 and T1. */
export const freezeAbControlPack = (task: AbTrialTask): AbFrozenControlPack => {
  const contextProfile = task.contextProfile ?? DEFAULT_CONTEXT_PROFILES[task.taskClass];
  const toolFloor = task.toolFloor ?? DEFAULT_TOOL_FLOOR_PROFILES[task.taskClass];
  const promptSha256 = createHash('sha256').update(task.prompt, 'utf8').digest('hex');

  return Object.freeze({
    taskClass: task.taskClass,
    contextProfile: Object.freeze({ ...contextProfile }),
    toolFloor: Object.freeze({ ...toolFloor }),
    prompt: task.prompt,
    promptSha256,
  });
};

const executeArm = async (
  opts: AbWorktreeStudyOptions,
  spec: AbArmSpec,
  worktreePath: string,
  task: AbTrialTask,
  controlPack: AbFrozenControlPack,
  pairIndex: number,
): Promise<AbArmOutcome> => {
  const metrics = await opts.runTrial({
    taskId: task.taskId,
    arm: spec.arm,
    armSpec: spec,
    worktreePath,
    controlPack,
    pairIndex,
  });
  return { ...metrics, worktreePath, commitSha: spec.commitSha };
};

/** Runs paired clean-room T0 vs. T1 trials in isolated git worktrees at pinned SHAs. */
export const runAbWorktreeStudy = async (options: AbWorktreeStudyOptions): Promise<AbStudyArtifact> => {
  if (!options.studyId.trim()) {
    throw new Error('AB_INVALID_STUDY_ID: studyId must be non-empty');
  }
  if (options.tasks.length === 0) {
    throw new Error('AB_EMPTY_TASKS: at least one trial task is required');
  }
  assertValidArmSpec(options.t0Spec, 'T0');
  assertValidArmSpec(options.t1Spec, 'T1');

  const orderingMode = options.orderingMode ?? 'interleaved';
  const seed = options.seed ?? DEFAULT_SEED;
  const shouldCleanup = options.cleanupWorktrees ?? true;
  let prngState = seed >>> 0;
  const trials: AbTrialRecord[] = [];

  for (let pairIndex = 0; pairIndex < options.tasks.length; pairIndex += 1) {
    const task = options.tasks[pairIndex];
    if (!task) {
      continue;
    }
    const controlPack = freezeAbControlPack(task);
    const [order, nextState] = resolveTrialOrder(orderingMode, pairIndex, prngState);
    prngState = nextState;

    const t0Path = path.join(options.worktreeBaseDir, options.studyId, `pair-${pairIndex}-t0`);
    const t1Path = path.join(options.worktreeBaseDir, options.studyId, `pair-${pairIndex}-t1`);
    await options.git.addWorktree(options.repoRoot, t0Path, options.t0Spec.commitSha);
    await options.git.addWorktree(options.repoRoot, t1Path, options.t1Spec.commitSha);

    try {
      const t0First = order === 'T0-first';
      const first = await executeArm(options, t0First ? options.t0Spec : options.t1Spec, t0First ? t0Path : t1Path, task, controlPack, pairIndex);
      const second = await executeArm(options, t0First ? options.t1Spec : options.t0Spec, t0First ? t1Path : t0Path, task, controlPack, pairIndex);
      trials.push({
        pairIndex,
        taskId: task.taskId,
        order,
        controlPack,
        t0: t0First ? first : second,
        t1: t0First ? second : first,
      });
    } finally {
      if (shouldCleanup) {
        await options.git.removeWorktree(options.repoRoot, t0Path);
        await options.git.removeWorktree(options.repoRoot, t1Path);
      }
    }
  }

  const nowMs = options.now ? options.now() : Date.now();
  return {
    schemaVersion: '1.0.0',
    studyId: options.studyId,
    createdAt: new Date(nowMs).toISOString(),
    repoRoot: options.repoRoot,
    t0Spec: options.t0Spec,
    t1Spec: options.t1Spec,
    orderingMode,
    seed,
    trials,
  };
};
