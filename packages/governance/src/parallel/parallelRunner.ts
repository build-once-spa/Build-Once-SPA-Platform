import { spawn, type ChildProcess } from 'node:child_process';
import os from 'node:os';
import { resolveParallelTasks } from './taskResolver.ts';
import type { ParallelRunReport, ParallelRunnerOptions, ParallelTaskResult, ResolvedParallelTask } from './types.ts';

function defaultStreamWriter(label: string, stream: 'stdout' | 'stderr', line: string): void {
  const target = stream === 'stderr' ? process.stderr : process.stdout;
  target.write(`[${label}] ${line}\n`);
}

function flushLines(pending: string, chunk: Buffer, onLine?: (line: string) => void): string {
  const combined = pending + chunk.toString('utf8');
  if (!onLine) return combined;

  const parts = combined.split(/\r?\n/);
  const remainder = parts.pop() ?? '';
  for (const part of parts) onLine(part);

  return remainder;
}

function terminateChild(child: ChildProcess): void {
  if (child.exitCode !== null || child.killed) return;

  try {
    child.kill('SIGTERM');
  } catch (err) {
    void err;
    return;
  }

  const timer = setTimeout(() => {
    if (child.exitCode !== null || child.killed) return;
    try {
      child.kill('SIGKILL');
    } catch (err) {
      void err;
    }
  }, 250);

  timer.unref();
}

function attachTaskListeners(
  task: ResolvedParallelTask,
  child: ChildProcess,
  activeChildren: Set<ChildProcess>,
  options: ParallelRunnerOptions,
  resolve: (result: ParallelTaskResult) => void,
): void {
  const startedAt = Date.now();
  const writer = options.stream ? (options.onStreamLine ?? defaultStreamWriter) : undefined;
  let stdout = '';
  let stderr = '';
  let outPending = '';
  let errPending = '';

  child.stdout?.on('data', (buf: Buffer) => {
    stdout += buf.toString('utf8');
    if (writer) outPending = flushLines(outPending, buf, (l) => writer(task.label, 'stdout', l));
  });

  child.stderr?.on('data', (buf: Buffer) => {
    stderr += buf.toString('utf8');
    if (writer) errPending = flushLines(errPending, buf, (l) => writer(task.label, 'stderr', l));
  });

  const finalize = (code: number | null, sig: NodeJS.Signals | null, err?: Error): void => {
    activeChildren.delete(child);
    if (writer && outPending) writer(task.label, 'stdout', outPending);
    if (writer && errPending) writer(task.label, 'stderr', errPending);
    if (err) stderr = stderr ? `${stderr}\n${err.message}` : err.message;

    const passed = err === undefined && code === 0 && sig === null;
    const status = passed ? 'pass' : sig === 'SIGTERM' || sig === 'SIGKILL' ? 'cancelled' : 'fail';
    resolve({ id: task.id, label: task.label, rawTarget: task.rawTarget, kind: task.kind, status, exitCode: code, signal: sig, durationMs: Date.now() - startedAt, stdout, stderr });
  };

  child.once('error', (err) => finalize(null, null, err));
  child.once('close', (code, sig) => finalize(code, sig));
}

function runOneTask(
  task: ResolvedParallelTask,
  activeChildren: Set<ChildProcess>,
  options: ParallelRunnerOptions,
): Promise<ParallelTaskResult> {
  return new Promise((resolve) => {
    const child = spawn(task.command, [...task.args], { cwd: task.cwd, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    activeChildren.add(child);
    attachTaskListeners(task, child, activeChildren, options, resolve);
  });
}

function cancelledResult(task: ResolvedParallelTask): ParallelTaskResult {
  return { id: task.id, label: task.label, rawTarget: task.rawTarget, kind: task.kind, status: 'cancelled', exitCode: null, signal: null, durationMs: 0, stdout: '', stderr: '' };
}

/** Validates targets and executes independent scripts/commands across a bounded worker pool. */
export async function runParallelTasks(
  targets: readonly string[],
  options: ParallelRunnerOptions,
): Promise<{ readonly report?: ParallelRunReport; readonly errors?: readonly string[] }> {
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
      if (failFast && res.status !== 'pass') cancelAll();
    }
  };

  try {
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  } finally {
    process.removeListener('SIGINT', onSigInt);
    process.removeListener('SIGTERM', onSigTerm);
  }

  return buildReport(results, options.cwd, concurrency, failFast, Date.now() - startedAt);
}

function buildReport(
  results: readonly ParallelTaskResult[],
  cwd: string,
  concurrency: number,
  failFast: boolean,
  totalDurationMs: number,
): { readonly report: ParallelRunReport } {
  const passed = results.filter((r) => r.status === 'pass').length;
  const failed = results.filter((r) => r.status === 'fail').length;
  const cancelled = results.filter((r) => r.status === 'cancelled').length;

  return {
    report: { ok: failed === 0 && cancelled === 0, cwd, concurrency, failFast, totalDurationMs, passed, failed, cancelled, results },
  };
}
