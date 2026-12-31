import { clampBootDelayMs } from './bootShell.ts';

/** Lifecycle phases for `createBootShellTimerController`. */
export type BootShellPhase = 'idle' | 'pending' | 'visible' | 'dismissed';

/** Injectable timer functions compatible with native `setTimeout`/`clearTimeout` and `node:test` mock timers. */
export interface BootShellTimerAdapter {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** Configuration for `createBootShellTimerController`. */
export interface BootShellTimerControllerOptions {
  /** Milliseconds to wait before revealing the boot indicator (clamped to `[0, 10000]`, defaults to `180`). */
  delayMs?: number;
  /** Invoked exactly once when `delayMs` elapses without prior dismissal. */
  onReveal?: () => void;
  /** Invoked once when `dismiss()` transitions the controller out of `'idle' | 'pending' | 'visible'`. */
  onDismiss?: (info: { readonly wasRevealed: boolean }) => void;
  /** Optional custom timer adapter; defaults to `globalThis.setTimeout`/`clearTimeout`. */
  timers?: BootShellTimerAdapter;
}

/** Immutable snapshot of the boot shell timer state. */
export interface BootShellTimerSnapshot {
  readonly phase: BootShellPhase;
  readonly delayMs: number;
  readonly revealed: boolean;
  readonly dismissed: boolean;
}

/** Deterministic timer controller governing delayed boot-shell reveal and early hydration dismissal. */
export interface BootShellTimerController {
  start(): BootShellTimerSnapshot;
  dismiss(): BootShellTimerSnapshot;
  getSnapshot(): BootShellTimerSnapshot;
}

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
