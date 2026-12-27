/** Domain contracts for shared demo busy/settled action feedback. */

/** Logical UI state announced by a shared action feedback status region. */
export type ActionUiState = 'idle' | 'busy' | 'settled' | 'error';

/** Structured record of one settled or failed action run. */
export interface ActionRunStamp {
  readonly at: Date;
  readonly runCount: number;
  readonly elapsedMs: number;
  readonly ok: boolean;
  readonly detail?: string;
}

/** Mutable run counter and re-entry guard shared by every trigger of one action. */
export interface ActionRunState {
  runCount: number;
  busy: boolean;
}

/** Minimal status live-region element contract for in-place updates. */
export interface ActionStatusLike {
  textContent: string | null;
  setAttribute(name: string, value: string): void;
}

/** Options for rendering the shared polite status live region. */
export interface ActionStatusMarkupOptions {
  readonly text?: string;
  readonly state?: ActionUiState;
}

/** Minimal label host inside an action button. */
export interface ActionLabelLike {
  textContent: string | null;
}

/** Minimal actionable element contract used by the shared busy/settled runner. */
export interface ActionButtonLike {
  textContent: string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  querySelector?(selector: string): ActionLabelLike | null;
  focus?(options?: FocusOptions): void;
}

/** Resolver so actions can re-find stable controls after a full render. */
export type ActionButtonTarget = ActionButtonLike | (() => ActionButtonLike | null);

/** Status element or resolver for in-place live-region updates. */
export type ActionStatusTarget = ActionStatusLike | (() => ActionStatusLike | null) | null;

/** One button participating in a shared action, with stable labels. */
export interface ActionButtonSpec {
  readonly button: ActionButtonTarget;
  readonly idleLabel: string | (() => string);
  readonly busyLabel?: string;
}

/** Focus target after settle; omit for default button, pass null to keep current focus. */
export type ActionFocusTarget = ActionButtonLike | (() => ActionButtonLike | null) | null;

/** Options for executing an action with immediate busy, deferred work, and settled feedback. */
export interface RunActionOptions<T> {
  readonly state: ActionRunState;
  readonly buttons: ReadonlyArray<ActionButtonSpec>;
  readonly status?: ActionStatusTarget;
  readonly busyStatusText?: string;
  readonly run: () => T | Promise<T>;
  readonly onSuccess?: (result: T, stamp: ActionRunStamp) => void;
  readonly onError?: (error: unknown, stamp: ActionRunStamp) => void;
  readonly focusTarget?: ActionFocusTarget;
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Discriminated result of one shared action attempt. */
export type ActionRunResult<T> =
  | { readonly kind: 'success'; readonly value: T; readonly stamp: ActionRunStamp }
  | { readonly kind: 'error'; readonly error: unknown; readonly stamp: ActionRunStamp }
  | { readonly kind: 'skipped'; readonly runCount: number };
