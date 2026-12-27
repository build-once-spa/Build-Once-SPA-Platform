import type {
  ActionRunStamp,
  ActionRunState,
  ActionStatusLike,
  ActionStatusMarkupOptions,
  ActionUiState,
} from './types.ts';

/** Creates a fresh per-action run counter and re-entry guard. */
export function createActionRunState(): ActionRunState {
  return { runCount: 0, busy: false };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Formats a local 24-hour clock time as `HH:MM:SS`. */
export function formatClockTime(at: Date): string {
  return `${pad2(at.getHours())}:${pad2(at.getMinutes())}:${pad2(at.getSeconds())}`;
}

/** Formats a settled or failed run as `Updated HH:MM:SS · run #N · Xms`. */
export function formatActionStamp(stamp: ActionRunStamp): string {
  const prefix = stamp.ok ? 'Updated' : 'Failed';
  const elapsed = `${Math.max(0, Math.round(stamp.elapsedMs))}ms`;
  const detail = stamp.detail ? ` — ${stamp.detail}` : '';
  return `${prefix} ${formatClockTime(stamp.at)} · run #${stamp.runCount} · ${elapsed}${detail}`;
}

function escapeStatusHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Projects an optional run stamp into shared status-region markup options. */
export function actionStatusView(stamp: ActionRunStamp | null | undefined): ActionStatusMarkupOptions {
  if (!stamp) return {};
  return { text: formatActionStamp(stamp), state: stamp.ok ? 'settled' : 'error' };
}

/** Renders the shared polite live-region status markup for an action. */
export function renderActionStatus(id: string, options: ActionStatusMarkupOptions = {}): string {
  const state = options.state ?? 'idle';
  const text = options.text ?? 'Ready';
  const attrs = `id="${escapeStatusHtml(id)}" class="action-feedback-status" role="status" aria-live="polite" aria-atomic="true"`;
  return `<div ${attrs} data-action-state="${state}">${escapeStatusHtml(text)}</div>`;
}

/** Applies busy/settled/error state and text to a live-region status element in place. */
export function setActionStatus(
  status: ActionStatusLike | null | undefined,
  text: string,
  state: ActionUiState,
): void {
  if (!status) return;

  status.textContent = text;
  status.setAttribute('data-action-state', state);
}
