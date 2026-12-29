import { formatClockTime as formatUiClockTime } from '@openwebclient/ui-chrome/chrome';
import { escapeHtml } from '@openwebclient/ui-kit/dom-utils';
import type {
  ActionRunStamp,
  ActionRunState,
  ActionStatusLike,
  ActionStatusMarkupOptions,
  ActionUiState,
} from './types.ts';

/** Creates a fresh per-action run counter and re-entry guard. */
export const createActionRunState = (): ActionRunState => {
  return { runCount: 0, busy: false };
};

/** Formats a local 24-hour clock time as `HH:MM:SS` via `@openwebclient/ui-chrome`. */
export const formatClockTime = (at: Date): string => {
  return formatUiClockTime(at.getTime());
};

/** Formats a settled or failed run as `Updated HH:MM:SS · run #N · Xms`. */
export const formatActionStamp = (stamp: ActionRunStamp): string => {
  const prefix = stamp.ok ? 'Updated' : 'Failed';
  const elapsed = `${Math.max(0, Math.round(stamp.elapsedMs))}ms`;
  const detail = stamp.detail ? ` — ${stamp.detail}` : '';
  return `${prefix} ${formatClockTime(stamp.at)} · run #${stamp.runCount} · ${elapsed}${detail}`;
};

/** Projects an optional run stamp into shared status-region markup options. */
export const actionStatusView = (stamp: ActionRunStamp | null | undefined): ActionStatusMarkupOptions => {
  if (!stamp) return {};
  return { text: formatActionStamp(stamp), state: stamp.ok ? 'settled' : 'error' };
};

/** Renders the shared polite live-region status markup for an action. */
export const renderActionStatus = (id: string, options: ActionStatusMarkupOptions = {}): string => {
  const state = options.state ?? 'idle';
  const text = options.text ?? 'Ready';
  const attrs = `id="${escapeHtml(id)}" class="action-feedback-status" role="status" aria-live="polite" aria-atomic="true"`;
  return `<div ${attrs} data-action-state="${state}">${escapeHtml(text)}</div>`;
};

/** Applies busy/settled/error state and text to a live-region status element in place. */
export const setActionStatus = (
  status: ActionStatusLike | null | undefined,
  text: string,
  state: ActionUiState,
): void => {
  if (!status) return;

  status.textContent = text;
  status.setAttribute('data-action-state', state);
};
