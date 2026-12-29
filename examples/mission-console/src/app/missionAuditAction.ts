import {
  runActionWithFeedback,
  type ActionButtonLike,
  type ActionRunResult,
  type ActionRunStamp,
} from '#shared';
import { runAllEnclaveBoundaryAudit, type EnclaveBoundaryVerdict } from '../features/enclave-audit/index.ts';
import type { MissionConsoleState } from '../features/fmv/index.ts';

/** Minimal scrollable action element used by the enclave audit feedback controller. */
export interface MissionAuditElementLike extends ActionButtonLike {
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

/** Minimal DOM root contract used by the enclave audit feedback controller. */
export interface MissionAuditRootLike {
  querySelector(selector: string): MissionAuditElementLike | null;
}

/** Injectable options for the 4-enclave audit with settled repeat-run feedback. */
export interface MissionAuditActionOptions {
  readonly rootEl: MissionAuditRootLike;
  readonly state: MissionConsoleState;
  readonly render: () => void;
  readonly triggerId: string;
  readonly scrollSelector: string;
  readonly compute?: (previewUnlocked: boolean) => { readonly verdicts: ReadonlyArray<EnclaveBoundaryVerdict> };
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Runs the 4-enclave audit, re-renders with a fresh settled stamp, scrolls, and restores focus. */
export const runMissionEnclaveAudit = (options: MissionAuditActionOptions): Promise<ActionRunResult<void>> => {
  const { rootEl, state, render, triggerId, scrollSelector } = options;
  const compute = options.compute ?? runAllEnclaveBoundaryAudit;
  const idleFor = (id: string): (() => string) => () =>
    id === 'btn-cold-start-audit'
      ? state.boundaryVerdicts.length > 0
        ? `Re-Run 4-Enclave Audit (${state.boundaryVerdicts.length} Logged)`
        : 'Run 4-Enclave Audit Now'
      : 'Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)';

  const runOptions = {
    state: state.auditRunState,
    buttons: [
      {
        button: () => rootEl.querySelector('#btn-cold-start-audit'),
        idleLabel: idleFor('btn-cold-start-audit'),
        busyLabel: 'Running 4-enclave audit…',
      },
      {
        button: () => rootEl.querySelector('#btn-audit-all-enclaves'),
        idleLabel: idleFor('btn-audit-all-enclaves'),
        busyLabel: 'Running 4-enclave audit…',
      },
    ],
    status: () => rootEl.querySelector('#enclave-audit-status'),
    busyStatusText: 'Running 4-enclave boundary audit…',
    run: () => {
      const audit = compute(state.previewUnlocked);
      state.boundaryVerdicts = [...audit.verdicts];
    },
    onSuccess: (_value: void, stamp: ActionRunStamp) => {
      state.auditRunStamp = stamp;
      render();
      rootEl.querySelector(scrollSelector)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    },
    onError: (_error: unknown, stamp: ActionRunStamp) => {
      state.auditRunStamp = stamp;
    },
    focusTarget: () => rootEl.querySelector(`#${triggerId}`),
    ...(options.scheduleAfterPaint ? { scheduleAfterPaint: options.scheduleAfterPaint } : {}),
    ...(options.now ? { now: options.now } : {}),
    ...(options.clock ? { clock: options.clock } : {}),
  };

  return runActionWithFeedback<void>(runOptions);
};
