/** Single interactive quest step inside a dismissible RFC-005 §2.5 Guided Walkthrough bar. */
export interface GuidedTourStep {
  readonly id: string;
  readonly prompt: string;
  readonly why: string;
  readonly targetSelector?: string;
}

/** Mutable completion and dismissal state for a demo's Guided Walkthrough Quest Bar. */
export interface GuidedTourState {
  dismissed: boolean;
  readonly completedIds: Set<string>;
}

const CHECK_ICON =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

const COMPASS_ICON =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>';

function escapeTourHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Creates an expanded-by-default guided tour state with zero steps completed. */
export function createGuidedTourState(): GuidedTourState {
  return { dismissed: false, completedIds: new Set<string>() };
}

/** Marks a guided tour step complete; returns `true` only on the first completion transition. */
export function markTourStepComplete(state: GuidedTourState, stepId: string): boolean {
  if (state.completedIds.has(stepId)) return false;
  state.completedIds.add(stepId);
  return true;
}

/** Renders the calm, dismissible Set-Theory-Game / Tableau-style Guided Walkthrough Quest Bar. */
export function renderGuidedTourBar(
  title: string,
  steps: ReadonlyArray<GuidedTourStep>,
  state: GuidedTourState,
): string {
  const doneCount = steps.filter((s) => state.completedIds.has(s.id)).length;
  const allDone = doneCount === steps.length && steps.length > 0;

  if (state.dismissed) {
    return `
      <div class="tour-restore-row">
        <button type="button" class="tour-restore-btn" id="btn-show-tour" aria-label="Show interactive guided walkthrough">
          ${COMPASS_ICON}<span>Show Guided Tour (${doneCount}/${steps.length} complete)</span>
        </button>
      </div>`;
  }

  const nextStep = steps.find((s) => !state.completedIds.has(s.id));

  return `
    <section class="tour-bar" id="guided-tour-bar" aria-label="Interactive Guided Walkthrough">
      <div class="tour-head">
        <div class="tour-title-wrap">
          <span class="tour-kicker">${COMPASS_ICON}<span>Interactive Guided Tour · ${doneCount}/${steps.length} Complete</span></span>
          <strong class="tour-title">${escapeTourHtml(title)}</strong>
        </div>
        <div class="tour-actions">
          <span class="http-pill" id="tour-progress-pill" role="status" aria-live="polite">${allDone ? 'All Steps Verified' : `Next: ${escapeTourHtml(nextStep?.prompt ?? '')}`}</span>
          <button type="button" id="btn-hide-tour" class="tour-hide-btn">Hide Tour</button>
        </div>
      </div>
      <ol class="tour-steps">
        ${steps.map((step, index) => {
          const done = state.completedIds.has(step.id);
          const isNext = !done && nextStep?.id === step.id;
          return `
            <li class="tour-step ${done ? 'done' : ''} ${isNext ? 'current' : ''}" data-tour-step="${escapeTourHtml(step.id)}">
              <div class="tour-step-head">
                <span class="tour-badge" aria-hidden="true">${done ? CHECK_ICON : String(index + 1)}</span>
                <span class="tour-step-prompt">Step ${index + 1}: ${escapeTourHtml(step.prompt)}</span>
              </div>
              <p class="tour-step-why">${escapeTourHtml(step.why)}</p>
              ${step.targetSelector && !done ? `<button type="button" class="tour-jump-btn" data-tour-jump="${escapeTourHtml(step.targetSelector)}">Take me there →</button>` : ''}
            </li>`;
        }).join('')}
      </ol>
    </section>`;
}

/** Binds Hide/Show Tour toggles and "Take me there" focus/scroll jumps on a rendered Guided Tour Bar. */
export function bindGuidedTourBar(
  rootEl: HTMLElement,
  state: GuidedTourState,
  onRerender: () => void,
): void {
  rootEl.querySelector('#btn-hide-tour')?.addEventListener('click', () => {
    state.dismissed = true;
    onRerender();
  });

  rootEl.querySelector('#btn-show-tour')?.addEventListener('click', () => {
    state.dismissed = false;
    onRerender();
  });

  rootEl.querySelectorAll<HTMLButtonElement>('[data-tour-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = btn.dataset['tourJump'];
      if (!sel) return;
      const target = rootEl.querySelector<HTMLElement>(sel);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target?.focus({ preventScroll: true });
    });
  });
}
