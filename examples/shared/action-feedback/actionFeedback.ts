import { yieldToNextPaint } from '@openwebclient/ui-chrome/chrome';
import { formatActionStamp, setActionStatus } from './actionStatus.ts';
import type {
  ActionButtonLike,
  ActionButtonSpec,
  ActionFocusTarget,
  ActionLabelLike,
  ActionRunResult,
  ActionRunStamp,
  ActionStatusLike,
  ActionStatusTarget,
  ActionUiState,
  RunActionOptions,
} from './types.ts';

interface FeedbackBindings {
  readonly buttons: ReadonlyArray<ActionButtonSpec>;
  readonly status?: ActionStatusTarget;
}

interface FocusBinding {
  readonly buttons: ReadonlyArray<ActionButtonSpec>;
  readonly focusTarget?: ActionFocusTarget;
}

const resolveButton = (spec: ActionButtonSpec): ActionButtonLike | null => {
  return typeof spec.button === 'function' ? spec.button() : spec.button;
};

const resolveStatus = (target: ActionStatusTarget | undefined): ActionStatusLike | null => {
  if (typeof target === 'function') return target();
  return target ?? null;
};

const resolveLabel = (spec: ActionButtonSpec): string => {
  return typeof spec.idleLabel === 'function' ? spec.idleLabel() : spec.idleLabel;
};

const labelHost = (button: ActionButtonLike): ActionLabelLike => {
  return button.querySelector?.('[data-action-label]') ?? button;
};

const applyButtonState = (button: ActionButtonLike | null, state: ActionUiState, label: string): void => {
  if (!button) return;

  labelHost(button).textContent = label;
  button.setAttribute('data-action-state', state);
  button.setAttribute('aria-busy', state === 'busy' ? 'true' : 'false');
  if (state === 'busy') button.setAttribute('aria-disabled', 'true');
  else button.removeAttribute('aria-disabled');
};

const defaultScheduleAfterPaint = (task: () => void): void => {
  void yieldToNextPaint().then(() => {
    if (typeof setTimeout === 'function') {
      setTimeout(task, 0);
      return;
    }
    task();
  });
};

const resolveFocus = (binding: FocusBinding): ActionButtonLike | null => {
  const target = binding.focusTarget;
  if (target === null) return null;
  if (typeof target === 'function') return target();
  if (target !== undefined) return target;
  const first = binding.buttons[0];
  return first ? resolveButton(first) : null;
};

const finalizeFeedback = (
  bindings: FeedbackBindings,
  stamp: ActionRunStamp,
  state: 'settled' | 'error',
): void => {
  bindings.buttons.forEach((spec) => {
    const current = resolveButton(spec);
    if (!current) return;
    applyButtonState(current, state, resolveLabel(spec));
  });
  setActionStatus(resolveStatus(bindings.status), formatActionStamp(stamp), state);
};

/** Runs an action with immediate busy feedback, paint-deferred work, settled stamp, and focus retention. */
export const runActionWithFeedback = async <T>(options: RunActionOptions<T>): Promise<ActionRunResult<T>> => {
  const state = options.state;
  if (state.busy) return { kind: 'skipped', runCount: state.runCount };

  const now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const clock = options.clock ?? (() => new Date());
  const schedule = options.scheduleAfterPaint ?? defaultScheduleAfterPaint;

  const startedAt = now();
  state.busy = true;
  state.runCount += 1;
  const runCount = state.runCount;

  for (const spec of options.buttons) {
    applyButtonState(resolveButton(spec), 'busy', spec.busyLabel ?? 'Running…');
  }
  setActionStatus(resolveStatus(options.status), options.busyStatusText ?? 'Running…', 'busy');

  try {
    await new Promise<void>((resolve) => {
      schedule(() => resolve());
    });
    const value = await options.run();

    const stamp: ActionRunStamp = {
      at: clock(),
      runCount,
      elapsedMs: now() - startedAt,
      ok: true,
    };
    options.onSuccess?.(value, stamp);
    finalizeFeedback(options, stamp, 'settled');
    resolveFocus(options)?.focus?.({ preventScroll: true });
    return { kind: 'success', value, stamp };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const stamp: ActionRunStamp = {
      at: clock(),
      runCount,
      elapsedMs: now() - startedAt,
      ok: false,
      detail,
    };

    options.onError?.(error, stamp);
    finalizeFeedback(options, stamp, 'error');
    resolveFocus(options)?.focus?.({ preventScroll: true });
    return { kind: 'error', error, stamp };
  } finally {
    state.busy = false;
  }
};
