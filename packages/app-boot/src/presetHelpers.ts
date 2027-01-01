import type { SpaBootPipelineOptions } from './types.ts';

/** Subset of `SpaBootPipelineOptions` safe to pass through from framework/app presets. */
export type SpaBootPassthroughOptions<
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
> = Pick<
  SpaBootPipelineOptions<TEnv, TPrepared, TServices, TMounted>,
  'env' | 'start' | 'dispose' | 'onPhase' | 'pageHideTarget' | 'now'
>;

/** Forwards the 6 standard preset passthrough options (`env`, `start`, `dispose`, `onPhase`, `pageHideTarget`, `now`). */
export function pickBootPassthroughOptions<
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
>(
  options: SpaBootPassthroughOptions<TEnv, TPrepared, TServices, TMounted>,
): SpaBootPassthroughOptions<TEnv, TPrepared, TServices, TMounted>;
export function pickBootPassthroughOptions(
  options: SpaBootPassthroughOptions<undefined, undefined, undefined, undefined>,
): SpaBootPassthroughOptions<undefined, undefined, undefined, undefined> {
  return {
    ...(options.env !== undefined ? { env: options.env } : {}),
    ...(options.start !== undefined ? { start: options.start } : {}),
    ...(options.dispose !== undefined ? { dispose: options.dispose } : {}),
    ...(options.onPhase !== undefined ? { onPhase: options.onPhase } : {}),
    ...(options.pageHideTarget !== undefined ? { pageHideTarget: options.pageHideTarget } : {}),
    ...(options.now !== undefined ? { now: options.now } : {}),
  };
}

/** Composes optional prepare callbacks into a single sequential async step. */
export const composePrepareSteps = (
  ...steps: ReadonlyArray<(() => unknown | Promise<unknown>) | undefined>
): (() => Promise<void>) => async (): Promise<void> => {
  for (const step of steps) {
    if (step) {
      await step();
    }
  }
};
