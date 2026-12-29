import {
  runActionWithFeedback,
  type ActionButtonLike,
  type ActionRunResult,
  type ActionRunStamp,
  type ActionRunState,
} from '#shared';
import type { BenchmarkComparison } from '#pnl/shared/types';
import { renderPnlBenchmarkMetrics } from './pnlProofSection.ts';

/** Minimal DOM element contract used by the 50K benchmark feedback controller. */
export interface PnlBenchmarkElementLike extends ActionButtonLike {
  innerHTML?: string;
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

/** Minimal DOM root contract used by the 50K benchmark feedback controller. */
export interface PnlBenchmarkRootLike {
  querySelector(selector: string): PnlBenchmarkElementLike | null;
}

/** Injectable options for the in-place 50K PnL benchmark runner. */
export interface PnlBenchmarkControllerOptions {
  readonly rootEl: PnlBenchmarkRootLike;
  readonly state: ActionRunState;
  readonly compute: () => BenchmarkComparison;
  readonly onBenchmark: (benchmark: BenchmarkComparison) => void;
  readonly onStamp?: (stamp: ActionRunStamp) => void;
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Controller running the PnL benchmark with paint-deferred busy feedback and in-place metrics. */
export interface PnlBenchmarkController {
  run(triggerId: string, scrollIntoView: boolean): Promise<ActionRunResult<BenchmarkComparison>>;
}

/** Creates the shared busy/settled controller for `btn-run-benchmark` and `btn-hero-benchmark`. */
export const createPnlBenchmarkController = (options: PnlBenchmarkControllerOptions): PnlBenchmarkController => {
  let succeeded = false;
  const proofButton = () => options.rootEl.querySelector('#btn-run-benchmark');
  const heroButton = () => options.rootEl.querySelector('#btn-hero-benchmark');

  const run = (triggerId: string, scrollIntoView: boolean): Promise<ActionRunResult<BenchmarkComparison>> => {
    const runOptions = {
      state: options.state,
      buttons: [
        {
          button: proofButton,
          idleLabel: () => (succeeded ? 'Re-Run Live 50K Benchmark' : 'Run Live 50K Benchmark'),
          busyLabel: 'Running 50K benchmark…',
        },
        {
          button: heroButton,
          idleLabel: () => (succeeded ? 'Re-Run Live 50K Benchmark' : 'Run Live 50K Benchmark'),
          busyLabel: 'Running 50K benchmark…',
        },
      ],
      status: () => options.rootEl.querySelector('#pnl-benchmark-status'),
      busyStatusText: 'Running live 50,000-row naive vs columnar benchmark…',
      run: options.compute,
      onSuccess: (benchmark: BenchmarkComparison, stamp: ActionRunStamp) => {
        succeeded = true;
        options.onBenchmark(benchmark);
        options.onStamp?.(stamp);
        const metrics = options.rootEl.querySelector('#pnl-benchmark-metrics');
        if (metrics) metrics.innerHTML = renderPnlBenchmarkMetrics(benchmark);
        if (scrollIntoView) options.rootEl.querySelector('#columnar-benchmark')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      },
      onError: (_error: unknown, stamp: ActionRunStamp) => {
        options.onStamp?.(stamp);
      },
      focusTarget: () => options.rootEl.querySelector(`#${triggerId}`),
      ...(options.scheduleAfterPaint ? { scheduleAfterPaint: options.scheduleAfterPaint } : {}),
      ...(options.now ? { now: options.now } : {}),
      ...(options.clock ? { clock: options.clock } : {}),
    };

    return runActionWithFeedback<BenchmarkComparison>(runOptions);
  };

  return { run };
};
