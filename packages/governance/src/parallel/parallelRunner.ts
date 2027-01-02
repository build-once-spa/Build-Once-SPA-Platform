import type { ChildProcess } from 'node:child_process';
import os from 'node:os';
import { PARALLEL_TASK_STATUS } from './parallelStatusEnums.ts';
import { runOneTask, terminateChild } from './processRunner.ts';
import { resolveParallelTasks } from './taskResolver.ts';
import type {
  ParallelRunReport,
  ParallelRunnerOptions,
  ParallelTaskResult,
  ResolvedParallelTask,
} from './types.ts';

const cancelledResult = (task: ResolvedParallelTask): ParallelTaskResult => {
  return {
    id: task.id,
    label: task.label,
    rawTarget: task.rawTarget,
    kind: task.kind,
    status: PARALLEL_TASK_STATUS.CANCELLED,
    exitCode: null,
    signal: null,
    durationMs: 0,
    stdout: '',
    stderr: '',
  };
};

const buildReport = (
  results: readonly ParallelTaskResult[],
  cwd: string,
  concurrency: number,
  failFast: boolean,
  totalDurationMs: number,
): { readonly report: ParallelRunReport } => {
  const passed = results.filter((r) => r.status === PARALLEL_TASK_STATUS.PASS).length;
  const failed = results.filter((r) => r.status === PARALLEL_TASK_STATUS.FAIL).length;
  const cancelled = results.filter((r) => r.status === PARALLEL_TASK_STATUS.CANCELLED).length;

  return {
    report: {
      ok: failed === 0 && cancelled === 0,
      cwd,
      concurrency,
      failFast,
      totalDurationMs,
      passed,
      failed,
      cancelled,
      results,
    },
  };
};

/** Validates targets and executes independent scripts/commands across a bounded worker pool. */
export const runParallelTasks = async (
  targets: readonly string[],
  options: ParallelRunnerOptions,
): Promise<{ readonly report?: ParallelRunReport; readonly errors?: readonly string[] }> => {
  const { tasks, errors } = resolveParallelTasks(targets, options.cwd);
  if (errors.length > 0) return { errors };

  const concurrency = Math.max(1, Math.min(tasks.length, options.concurrency ?? os.availableParallelism()));
  const failFast = Boolean(options.failFast);
  const startedAt = Date.now();
  const activeChildren = new Set<ChildProcess>();
  const results = new Array<ParallelTaskResult>(tasks.length);

  let nextIdx = 0;
  let aborted = false;

  const cancelAll = (): void => {
    aborted = true;
    for (const child of activeChildren) terminateChild(child);
  };

  const onSigInt = (): void => cancelAll();
  const onSigTerm = (): void => cancelAll();
  process.once('SIGINT', onSigInt);
  process.once('SIGTERM', onSigTerm);

  const worker = async (): Promise<void> => {
    while (nextIdx < tasks.length) {
      const idx = nextIdx;
      nextIdx += 1;
      const task = tasks[idx];
      if (!task) return;

      if (aborted) {
        results[idx] = cancelledResult(task);
        continue;
      }

      const res = await runOneTask(task, activeChildren, options);
      results[idx] = res;
      if (failFast && res.status !== PARALLEL_TASK_STATUS.PASS) cancelAll();
    }
  };

  try {
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  } finally {
    process.removeListener('SIGINT', onSigInt);
    process.removeListener('SIGTERM', onSigTerm);
  }

  return buildReport(results, options.cwd, concurrency, failFast, Date.now() - startedAt);
};
