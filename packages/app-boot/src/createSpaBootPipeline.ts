import { createDisposalStack, resolvePageHideTarget } from './disposalStack.ts';
import { runBootPhase } from './phaseRunner.ts';
import type {
  BootDisposeContext,
  BootStepHelpers,
  BootTraceEntry,
  PageHideListener,
  PageHideTargetLike,
  SpaBootHandle,
  SpaBootPipeline,
  SpaBootPipelineOptions,
} from './types.ts';

const defaultNow = (): number => {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
};

const isPersistedPageHideEvent = (event: unknown): boolean =>
  typeof event === 'object' &&
  event !== null &&
  'persisted' in event &&
  event.persisted === true;

/**
 * Creates a deterministic 7-phase SPA boot pipeline (`env -> prepare -> services -> mount -> preloadRoute -> start -> dispose`)
 * with typed context passing, LIFO `onDispose` cleanup wired to `pagehide`, and structured `BootTraceEntry[]` reporting.
 */
export const createSpaBootPipeline = <
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
>(
  options: SpaBootPipelineOptions<TEnv, TPrepared, TServices, TMounted> = {},
): SpaBootPipeline<TEnv, TPrepared, TServices, TMounted> => {
  const trace: BootTraceEntry[] = [];
  const stack = createDisposalStack();
  const phaseOpts = { trace, now: options.now ?? defaultNow, onPhase: options.onPhase };
  const helpers: BootStepHelpers = { onDispose: (fn) => stack.push(fn) };

  let envVal: TEnv | undefined;
  let preparedVal: TPrepared | undefined;
  let servicesVal: TServices | undefined;
  let mountedVal: TMounted | undefined;

  let disposed = false;
  let disposePromise: Promise<void> | undefined;
  let attachedTarget: PageHideTargetLike | undefined;
  let pageHideListener: PageHideListener | undefined;

  const detachPageHide = (): void => {
    if (attachedTarget && pageHideListener) {
      attachedTarget.removeEventListener('pagehide', pageHideListener);
    }
    attachedTarget = undefined;
    pageHideListener = undefined;
  };

  const dispose = (): Promise<void> => {
    if (disposePromise) return disposePromise;
    disposed = true;
    detachPageHide();

    const disposeStep = options.dispose;
    const hasCleanup = Boolean(disposeStep) || stack.size() > 0;
    const disposeFn = hasCleanup
      ? async (): Promise<void> => {
          const ctx: BootDisposeContext<TEnv, TPrepared, TServices, TMounted> = {
            env: envVal,
            prepared: preparedVal,
            services: servicesVal,
            mounted: mountedVal,
          };
          if (disposeStep) await disposeStep(ctx);
          await stack.drainLifo();
        }
      : undefined;

    disposePromise = runBootPhase('dispose', disposeFn, undefined, phaseOpts);
    return disposePromise;
  };

  const attachPageHide = (): void => {
    const target = resolvePageHideTarget(options.pageHideTarget);
    if (!target || disposed) return;
    attachedTarget = target;
    pageHideListener = (event?: unknown) => {
      if (isPersistedPageHideEvent(event)) return;
      void dispose();
    };
    target.addEventListener('pagehide', pageHideListener);
  };

  const boot = async (): Promise<SpaBootHandle<TEnv, TPrepared, TServices, TMounted>> => {
    attachPageHide();
    try {
      const { env: envStep, prepare: prepStep, services: svcStep, mount: mountStep } = options;
      const { preloadRoute: preloadStep, start: startStep } = options;

      envVal = await runBootPhase('env', envStep ? () => envStep(helpers) : undefined, undefined, phaseOpts);

      preparedVal = await runBootPhase(
        'prepare',
        prepStep ? () => prepStep({ ...helpers, env: envVal }) : undefined,
        undefined,
        phaseOpts,
      );

      servicesVal = await runBootPhase(
        'services',
        svcStep ? () => svcStep({ ...helpers, env: envVal, prepared: preparedVal }) : undefined,
        undefined,
        phaseOpts,
      );

      mountedVal = await runBootPhase(
        'mount',
        mountStep ? () => mountStep({ ...helpers, env: envVal, prepared: preparedVal, services: servicesVal }) : undefined,
        undefined,
        phaseOpts,
      );

      const fullCtx = { ...helpers, env: envVal, prepared: preparedVal, services: servicesVal, mounted: mountedVal };
      await runBootPhase('preloadRoute', preloadStep ? () => preloadStep(fullCtx) : undefined, undefined, phaseOpts);
      await runBootPhase('start', startStep ? () => startStep(fullCtx) : undefined, undefined, phaseOpts);

      return {
        env: envVal,
        prepared: preparedVal,
        services: servicesVal,
        mounted: mountedVal,
        onDispose: helpers.onDispose,
        getBootTrace: () => [...trace],
        isDisposed: () => disposed,
        dispose,
      };
    } catch (err) {
      await dispose().catch(() => undefined);
      throw err;
    }
  };

  return { boot, getBootTrace: () => [...trace], dispose };
};
