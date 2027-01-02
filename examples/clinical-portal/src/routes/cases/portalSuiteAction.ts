import {
  runActionWithFeedback,
  type ActionButtonLike,
  type ActionRunResult,
  type ActionRunStamp,
  type ActionRunState,
} from '#shared';
import {
  CLINICAL_PM_SCORECARD_COPY,
  runFullBoundaryVerificationSuite,
  type AbacPolicyDecision,
} from '#portal/features/abac/index';
import type { SyntheticIntakeCase } from '#portal/shared/data/portalData';

/** Minimal scrollable action element used by the 7-probe suite feedback controller. */
export interface SuiteElementLike extends ActionButtonLike {
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

/** Minimal DOM root used by the 7-probe suite feedback controller. */
export interface SuiteRootLike {
  querySelector(selector: string): SuiteElementLike | null;
}

/** Mutable portal state slice updated by the 7-probe suite. */
export interface PortalSuiteRunState {
  cases: SyntheticIntakeCase[];
  suiteSummary: string;
  auditLog: AbacPolicyDecision[];
  suiteRunState: ActionRunState;
  suiteRunStamp: ActionRunStamp | null;
}

/** Injectable options for running the 7-probe boundary suite with settled feedback. */
export interface PortalSuiteRunOptions {
  readonly rootEl: SuiteRootLike;
  readonly state: PortalSuiteRunState;
  readonly render: () => void;
  readonly triggerId: string;
  readonly scrollSelector: string;
  readonly suiteButtonLabel?: string;
  readonly runSuite?: typeof runFullBoundaryVerificationSuite;
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Runs the 7-probe suite once, re-renders settled state, scrolls, and restores button focus. */
export const runPortalBoundarySuite = (options: PortalSuiteRunOptions): Promise<ActionRunResult<void>> => {
  const { rootEl, state, render, triggerId, scrollSelector } = options;
  const button = (id: string) => (): SuiteElementLike | null => rootEl.querySelector(`#${id}`);
  const idleFor = (id: string): (() => string) => () =>
    id === 'btn-cold-start-proof' && state.suiteSummary
      ? 'Re-Run 7-Probe Proof (7/7 Passed)'
      : id === 'btn-cold-start-proof'
        ? 'Run 7-Probe Proof Now'
        : options.suiteButtonLabel ?? 'Run Full 7-Probe Boundary Suite';
  const suiteRunner = options.runSuite ?? runFullBoundaryVerificationSuite;

  const runOptions = {
    state: state.suiteRunState,
    buttons: [
      {
        button: button('btn-cold-start-proof'),
        idleLabel: idleFor('btn-cold-start-proof'),
        busyLabel: 'Running 7-probe proof…',
      },
      {
        button: button('btn-run-boundary-suite'),
        idleLabel: idleFor('btn-run-boundary-suite'),
        busyLabel: 'Running 7-probe proof…',
      },
    ],
    status: () => rootEl.querySelector('#abac-suite-status'),
    busyStatusText: 'Running 7-probe boundary verification…',
    run: () => {
      const suite = suiteRunner(state.cases);
      state.suiteSummary =
        suite.passedAssertions === suite.totalProbes
          ? CLINICAL_PM_SCORECARD_COPY.headline
          : `${suite.passedAssertions} of ${suite.totalProbes} Security Checks Passed`;
      state.auditLog = [...suite.decisions, ...state.auditLog].slice(0, 12);
    },
    onSuccess: (_value: void, stamp: ActionRunStamp) => {
      state.suiteRunStamp = stamp;
      render();
      rootEl.querySelector(scrollSelector)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    },
    onError: (_error: unknown, stamp: ActionRunStamp) => {
      state.suiteRunStamp = stamp;
    },
    focusTarget: () => rootEl.querySelector(`#${triggerId}`),
    ...(options.scheduleAfterPaint ? { scheduleAfterPaint: options.scheduleAfterPaint } : {}),
    ...(options.now ? { now: options.now } : {}),
    ...(options.clock ? { clock: options.clock } : {}),
  };

  return runActionWithFeedback<void>(runOptions);
};
