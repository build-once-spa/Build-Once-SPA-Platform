import {
  runActionWithFeedback,
  type ActionButtonLike,
  type ActionRunResult,
  type ActionRunStamp,
  type ActionRunState,
} from '#shared';
import type { Dna2BitBenchmarkResult } from '#bio/shared/types';
import { renderDnaBenchmarkMetricCards } from './helixAndBenchmarkSections.ts';

/** Minimal DOM element contract used by the DNA benchmark feedback controller. */
export interface BioBenchmarkElementLike extends ActionButtonLike {
  innerHTML?: string;
  scrollIntoView?(options?: ScrollIntoViewOptions): void;
}

/** Minimal DOM root contract used by the DNA benchmark feedback controller. */
export interface BioBenchmarkRootLike {
  querySelector(selector: string): BioBenchmarkElementLike | null;
}

/** Injectable options for the in-place 100K-base DNA benchmark runner. */
export interface BioBenchmarkControllerOptions {
  readonly rootEl: BioBenchmarkRootLike;
  readonly state: ActionRunState;
  readonly compute: () => Dna2BitBenchmarkResult;
  readonly onBenchmark: (benchmark: Dna2BitBenchmarkResult) => void;
  readonly onStamp?: (stamp: ActionRunStamp) => void;
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Controller running the benchmark with busy feedback and in-place metrics updates. */
export interface BioBenchmarkController {
  run(triggerId: string, scrollIntoView: boolean): Promise<ActionRunResult<Dna2BitBenchmarkResult>>;
}

/** Creates the shared busy/settled controller for `btn-run-dna-race` and `btn-hero-race`. */
export const createBioBenchmarkController = (options: BioBenchmarkControllerOptions): BioBenchmarkController => {
  let succeeded = false;
  const raceButton = () => options.rootEl.querySelector('#btn-run-dna-race');
  const heroButton = () => options.rootEl.querySelector('#btn-hero-race');

  const run = (triggerId: string, scrollIntoView: boolean): Promise<ActionRunResult<Dna2BitBenchmarkResult>> => {
    const runOptions = {
      state: options.state,
      buttons: [
        {
          button: raceButton,
          idleLabel: () => (succeeded ? 'Re-Run 100,000-Base Speed & Memory Race' : 'Run 100,000-Base Speed & Memory Race'),
          busyLabel: 'Running 100,000-base race…',
        },
        {
          button: heroButton,
          idleLabel: () => (succeeded ? 'Re-Run 100K-Base Speed Race' : 'Run 100K-Base Speed Race'),
          busyLabel: 'Running 100K-base race…',
        },
      ],
      status: () => options.rootEl.querySelector('#dna-benchmark-status'),
      busyStatusText: 'Running 100,000-base speed and memory race…',
      run: options.compute,
      onSuccess: (benchmark: Dna2BitBenchmarkResult, stamp: ActionRunStamp) => {
        succeeded = true;
        options.onBenchmark(benchmark);
        options.onStamp?.(stamp);
        const metrics = options.rootEl.querySelector('#dna-benchmark-metrics');
        if (metrics) metrics.innerHTML = renderDnaBenchmarkMetricCards(benchmark);
        if (scrollIntoView) options.rootEl.querySelector('#dna-benchmark')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      },
      onError: (_error: unknown, stamp: ActionRunStamp) => {
        options.onStamp?.(stamp);
      },
      focusTarget: () => options.rootEl.querySelector(`#${triggerId}`),
      ...(options.scheduleAfterPaint ? { scheduleAfterPaint: options.scheduleAfterPaint } : {}),
      ...(options.now ? { now: options.now } : {}),
      ...(options.clock ? { clock: options.clock } : {}),
    };

    return runActionWithFeedback<Dna2BitBenchmarkResult>(runOptions);
  };

  return { run };
};
