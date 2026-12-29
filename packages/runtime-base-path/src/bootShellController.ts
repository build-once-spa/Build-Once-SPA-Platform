import { clampBootDelayMs } from './bootShell.ts';
import type {
  BootShellPhase,
  BootShellTimerAdapter,
  BootShellTimerController,
  BootShellTimerControllerOptions,
  BootShellTimerSnapshot,
} from './types.ts';

const createDefaultTimerAdapter = (): BootShellTimerAdapter => {
  const active = new Map<symbol, ReturnType<typeof globalThis.setTimeout>>();
  return {
    setTimeout(callback: () => void, ms: number): unknown {
      const token = Symbol('boot-shell-timer');
      const handle = globalThis.setTimeout(() => {
        active.delete(token);
        callback();
      }, ms);
      active.set(token, handle);
      return token;
    },
    clearTimeout(handle: unknown): void {
      if (typeof handle !== 'symbol') return;
      const ref = active.get(handle);
      if (ref !== undefined) {
        active.delete(handle);
        globalThis.clearTimeout(ref);
      }
    },
  };
};

/**
 * Creates a deterministic state controller that reveals the boot indicator strictly after
 * `delayMs` elapses (never sooner) and cancels cleanly if `dismiss()` runs first.
 */
export const createBootShellTimerController = (
  options?: BootShellTimerControllerOptions,
): BootShellTimerController => {
  const safeDelayMs = clampBootDelayMs(options?.delayMs);
  const adapter = options?.timers ?? createDefaultTimerAdapter();

  let phase: BootShellPhase = 'idle';
  let revealed = false;
  let dismissed = false;
  let hasTimer = false;
  let timerHandle: unknown = null;

  const getSnapshot = (): BootShellTimerSnapshot => {
    return {
      phase,
      delayMs: safeDelayMs,
      revealed,
      dismissed,
    };
  };

  const handleReveal = (): void => {
    if (phase !== 'pending') return;
    hasTimer = false;
    timerHandle = null;
    phase = 'visible';
    revealed = true;
    options?.onReveal?.();
  };

  const start = (): BootShellTimerSnapshot => {
    if (phase !== 'idle') return getSnapshot();
    phase = 'pending';
    hasTimer = true;
    timerHandle = adapter.setTimeout(handleReveal, safeDelayMs);
    return getSnapshot();
  };

  const dismiss = (): BootShellTimerSnapshot => {
    if (phase === 'dismissed') return getSnapshot();
    if (hasTimer) {
      const handle = timerHandle;
      hasTimer = false;
      timerHandle = null;
      adapter.clearTimeout(handle);
    }
    phase = 'dismissed';
    dismissed = true;
    options?.onDismiss?.({ wasRevealed: revealed });
    return getSnapshot();
  };

  return {
    start,
    dismiss,
    getSnapshot,
  };
};
