import { spawn, type ChildProcess } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { DEFAULT_RETRY_DELAY_MS } from '@build-once-spa/contracts/governance';
import { PARALLEL_TASK_STATUS } from './parallelStatusEnums.ts';
import type { ParallelRunnerOptions, ParallelTaskResult, ResolvedParallelTask } from './types.ts';

const defaultStreamWriter = (label: string, stream: 'stdout' | 'stderr', line: string): void => {
  const target = stream === 'stderr' ? process.stderr : process.stdout;
  target.write(`[${label}] ${line}\n`);
};

const flushLines = (pending: string, chunk: Buffer, onLine?: (line: string) => void): string => {
  const combined = pending + chunk.toString('utf8');
  if (!onLine) return combined;

  const parts = combined.split(/\r?\n/);
  const remainder = parts.pop() ?? '';
  for (const part of parts) onLine(part);

  return remainder;
};

/** Terminates an active child process cleanly with SIGTERM followed by SIGKILL fallback. */
export const terminateChild = (child: ChildProcess): void => {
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
  }, DEFAULT_RETRY_DELAY_MS);

  timer.unref();
};

const attachTaskListeners = (
  task: ResolvedParallelTask,
  child: ChildProcess,
  activeChildren: Set<ChildProcess>,
  options: ParallelRunnerOptions,
  resolve: (result: ParallelTaskResult) => void,
): void => {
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
    const status = passed
      ? PARALLEL_TASK_STATUS.PASS
      : sig === 'SIGTERM' || sig === 'SIGKILL'
        ? PARALLEL_TASK_STATUS.CANCELLED
        : PARALLEL_TASK_STATUS.FAIL;
    resolve({
      id: task.id,
      label: task.label,
      rawTarget: task.rawTarget,
      kind: task.kind,
      status,
      exitCode: code,
      signal: sig,
      durationMs: Date.now() - startedAt,
      stdout,
      stderr,
    });
  };

  child.once('error', (err) => finalize(null, null, err));
  child.once('close', (code, sig) => finalize(code, sig));
};

/** Spawns a single parallel task with shell=false and captures its output and lifecycle result. */
export const runOneTask = (
  task: ResolvedParallelTask,
  activeChildren: Set<ChildProcess>,
  options: ParallelRunnerOptions,
): Promise<ParallelTaskResult> => {
  return new Promise((resolve) => {
    const child = spawn(task.command, [...task.args], {
      cwd: task.cwd,
      shell: false,
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    activeChildren.add(child);
    attachTaskListeners(task, child, activeChildren, options, resolve);
  });
};
