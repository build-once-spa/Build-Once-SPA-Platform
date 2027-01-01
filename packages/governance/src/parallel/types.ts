import type { ParallelTaskStatus } from './parallelStatusEnums.ts';

/** Classification of a resolved parallel execution target. */
export type ParallelTaskKind = 'npm-script' | 'node-script' | 'executable';

/** Normalized command invocation resolved before any child process spawns. */
export interface ResolvedParallelTask {
  readonly id: number;
  readonly label: string;
  readonly rawTarget: string;
  readonly kind: ParallelTaskKind;
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
}

/** Terminal state recorded for one task after parallel execution settles. */
export interface ParallelTaskResult {
  readonly id: number;
  readonly label: string;
  readonly rawTarget: string;
  readonly kind: ParallelTaskKind;
  readonly status: ParallelTaskStatus;
  readonly exitCode: number | null;
  readonly signal: string | null;
  readonly durationMs: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Aggregated execution report returned by `runParallelTasks`. */
export interface ParallelRunReport {
  readonly ok: boolean;
  readonly cwd: string;
  readonly concurrency: number;
  readonly failFast: boolean;
  readonly totalDurationMs: number;
  readonly passed: number;
  readonly failed: number;
  readonly cancelled: number;
  readonly results: readonly ParallelTaskResult[];
}

/** Options controlling bounded concurrency, cancellation, and live output streaming. */
export interface ParallelRunnerOptions {
  readonly cwd: string;
  readonly concurrency?: number;
  readonly failFast?: boolean;
  readonly stream?: boolean;
  readonly verbose?: boolean;
  readonly onStreamLine?: (label: string, stream: 'stdout' | 'stderr', line: string) => void;
}
