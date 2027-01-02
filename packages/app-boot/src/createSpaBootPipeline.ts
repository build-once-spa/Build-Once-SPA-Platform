import { BOOT_PHASE } from './bootPhaseDomains.ts';
import { createDisposalStack, resolvePageHideTarget } from './disposalStack.ts';
import { runBootPhase } from './phaseRunner.ts';
import type {
  BootDisposable,
  BootDisposeContext,
  BootStepHelpers,
  BootTraceEntry,
  PageHideListener,
  PageHideTargetLike,
  SpaBootHandle,
  SpaBootPipeline,
  SpaBootPipelineOptions,
} from './types.ts';

const defaultNow = (): number =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

const isPersistedPageHideEvent = (event: unknown): boolean =>
  typeof event === 'object' &&
  event !== null &&
  'persisted' in event &&
  event.persisted === true;

/**
 * Creates a deterministic 7-phase SPA boot pipeline (`env -> prepare -> services -> mount -> preloadRoute -> start -> dispose`)
 * with typed context passing, LIFO `onDispose` cleanup wired to `pagehide`, and structured `BootTraceEntry[]` reporting.
 */
export function createSpaBootPipeline(): SpaBootPipeline<undefined, undefined, undefined, undefined>;
export function createSpaBootPipeline<
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
>(
  options: SpaBootPipelineOptions<TEnv, TPrepared, TServices, TMounted>,
): SpaBootPipeline<TEnv, TPrepared, TServices, TMounted>;
export function createSpaBootPipeline(
  options: SpaBootPipelineOptions<unknown, unknown, unknown, unknown> = {},
): SpaBootPipeline<unknown, unknown, unknown, unknown> {
  const trace: BootTraceEntry[] = [];
  const stack = createDisposalStack();
  const phaseOpts = { trace, now: options.now ?? defaultNow, onPhase: options.onPhase };
  const track = <T extends BootDisposable>(resource: T): T => {
    stack.push(() => ('dispose' in resource ? resource.dispose() : resource.unmount()));
    return resource;
  };
  const helpers: BootStepHelpers = {
    onDispose: (fn) => stack.push(fn),
    track,
  };

  let envVal: unknown;
  let preparedVal: unknown;
  let servicesVal: unknown;
  let mountedVal: unknown;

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
        const ctx: BootDisposeContext<unknown, unknown, unknown, unknown> = {
          env: envVal,
          prepared: preparedVal,
          services: servicesVal,
          mounted: mountedVal,
        };
        if (disposeStep) await disposeStep(ctx);
        await stack.drainLifo();
      }
      : undefined;

    disposePromise = runBootPhase(BOOT_PHASE.DISPOSE, disposeFn, undefined, phaseOpts);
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

  const boot = async (): Promise<SpaBootHandle<unknown, unknown, unknown, unknown>> => {
    attachPageHide();
    try {
      const { env: envStep, prepare: prepStep, services: svcStep, mount: mountStep } = options;
      const { preloadRoute: preloadStep, start: startStep } = options;

      envVal = await runBootPhase(BOOT_PHASE.ENV, envStep ? () => envStep(helpers) : undefined, undefined, phaseOpts);
      const envCtx = { ...helpers, env: envVal };
      preparedVal = await runBootPhase(BOOT_PHASE.PREPARE, prepStep ? () => prepStep(envCtx) : undefined, undefined, phaseOpts);

      const prepCtx = { ...envCtx, prepared: preparedVal };
      servicesVal = await runBootPhase(BOOT_PHASE.SERVICES, svcStep ? () => svcStep(prepCtx) : undefined, undefined, phaseOpts);
      const svcCtx = { ...prepCtx, services: servicesVal };
      mountedVal = await runBootPhase(BOOT_PHASE.MOUNT, mountStep ? () => mountStep(svcCtx) : undefined, undefined, phaseOpts);

      const fullCtx = {
        ...helpers,
        env: envVal,
        prepared: preparedVal,
        services: servicesVal,
        mounted: mountedVal,
      };
      await runBootPhase(BOOT_PHASE.PRELOAD_ROUTE, preloadStep ? () => preloadStep(fullCtx) : undefined, undefined, phaseOpts);
      await runBootPhase(BOOT_PHASE.START, startStep ? () => startStep(fullCtx) : undefined, undefined, phaseOpts);

      return {
        env: envVal,
        prepared: preparedVal,
        services: servicesVal,
        mounted: mountedVal,
        onDispose: helpers.onDispose,
        track: helpers.track,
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
}
