import { BOOT_PHASE, BOOT_TRACE_STATUS } from './bootPhaseDomains.ts';
import type { BootPhase, BootTraceEntry } from './types.ts';

/** Canonical 7-phase deterministic order for `createSpaBootPipeline`. */
export const BOOT_PHASES = [
  BOOT_PHASE.ENV,
  BOOT_PHASE.PREPARE,
  BOOT_PHASE.SERVICES,
  BOOT_PHASE.MOUNT,
  BOOT_PHASE.PRELOAD_ROUTE,
  BOOT_PHASE.START,
  BOOT_PHASE.DISPOSE,
] as const satisfies readonly BootPhase[];

/** Formats an unknown thrown value into a concise trace detail string. */
const formatErrorDetail = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** Options for executing and tracing a single boot phase. */
interface RunBootPhaseOptions {
  readonly trace: BootTraceEntry[];
  readonly now: () => number;
  readonly onPhase?: ((entry: BootTraceEntry) => void) | undefined;
}

const recordEntry = (
  options: RunBootPhaseOptions,
  entry: BootTraceEntry,
): void => {
  options.trace.push(entry);
  options.onPhase?.(entry);
};

/**
 * Executes a single boot phase if defined, or records a `'skipped'` trace entry.
 * Always records `'ok'` or `'error'` with `durationMs` and invokes `onPhase`.
 */
export const runBootPhase = async <T>(
  phase: BootPhase,
  fn: (() => T | Promise<T>) | undefined,
  fallback: T,
  options: RunBootPhaseOptions,
): Promise<T> => {
  if (!fn) {
    recordEntry(options, { phase, status: BOOT_TRACE_STATUS.SKIPPED, durationMs: 0 });
    return fallback;
  }

  const startedAt = options.now();
  try {
    const result = await fn();
    const durationMs = Math.max(0, options.now() - startedAt);
    recordEntry(options, { phase, status: BOOT_TRACE_STATUS.OK, durationMs });
    return result;
  } catch (err) {
    const durationMs = Math.max(0, options.now() - startedAt);
    const detail = formatErrorDetail(err);
    recordEntry(options, {
      phase,
      status: BOOT_TRACE_STATUS.ERROR,
      durationMs,
      detail,
    });
    throw err;
  }
};
