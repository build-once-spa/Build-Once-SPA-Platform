/** Deterministic 7-phase lifecycle order for SPA boot pipelines. */
export type BootPhase =
  | 'env'
  | 'prepare'
  | 'services'
  | 'mount'
  | 'preloadRoute'
  | 'start'
  | 'dispose';

/** Outcome status recorded for each boot phase in the structured trace. */
export type BootTraceStatus = 'ok' | 'skipped' | 'error';

/** Structured timing and outcome entry for a single boot phase. */
export interface BootTraceEntry {
  readonly phase: BootPhase;
  readonly status: BootTraceStatus;
  readonly durationMs: number;
  readonly detail?: string;
}

/** Cleanup callback registered via `onDispose` and executed in LIFO order. */
export type DisposeCallback = () => void | Promise<void>;

/** Listener signature for `pagehide` lifecycle targets, accepting an optional event payload. */
export type PageHideListener = (event?: unknown) => void;

/** Structural event target contract for SSR-safe `pagehide` listener wiring. */
export interface PageHideTargetLike {
  addEventListener(type: string, listener: PageHideListener): void;
  removeEventListener(type: string, listener: PageHideListener): void;
}

/** Resource with a `dispose()` or `unmount()` lifecycle cleanup method. */
export type BootDisposable =
  | { readonly dispose: () => void | Promise<void> }
  | { readonly unmount: () => void | Promise<void> };

/** Helpers passed to each boot phase for registering LIFO cleanup callbacks. */
export interface BootStepHelpers {
  readonly onDispose: (fn: DisposeCallback) => void;
  readonly track: <T extends BootDisposable>(resource: T) => T;
}

/** Accumulated typed context available after `env` completes. */
export interface BootEnvContext<TEnv> extends BootStepHelpers {
  readonly env: TEnv;
}

/** Accumulated typed context available after `prepare` completes. */
export interface BootPrepareContext<TEnv, TPrepared> extends BootEnvContext<TEnv> {
  readonly prepared: TPrepared;
}

/** Accumulated typed context available after `services` completes. */
export interface BootServicesContext<TEnv, TPrepared, TServices>
  extends BootPrepareContext<TEnv, TPrepared> {
  readonly services: TServices;
}

/** Accumulated typed context available after `mount` completes. */
export interface BootMountContext<TEnv, TPrepared, TServices, TMounted>
  extends BootServicesContext<TEnv, TPrepared, TServices> {
  readonly mounted: TMounted;
}

/** Partial context passed to the optional `dispose` hook. */
export interface BootDisposeContext<TEnv, TPrepared, TServices, TMounted> {
  readonly env: TEnv | undefined;
  readonly prepared: TPrepared | undefined;
  readonly services: TServices | undefined;
  readonly mounted: TMounted | undefined;
}

type PhaseStepOption<K extends string, TResult> = [undefined] extends [TResult]
  ? { readonly [P in K]?: unknown }
  : { readonly [P in K]: (...args: never[]) => unknown };

/** Configuration options for `createSpaBootPipeline`. */
export type SpaBootPipelineOptions<
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
> = {
  readonly env?: ((helpers: BootStepHelpers) => TEnv | Promise<TEnv>) | undefined;
  readonly prepare?: ((ctx: BootEnvContext<NoInfer<TEnv>>) => TPrepared | Promise<TPrepared>) | undefined;
  readonly services?:
    | ((ctx: BootPrepareContext<NoInfer<TEnv>, NoInfer<TPrepared>>) => TServices | Promise<TServices>)
    | undefined;
  readonly mount?:
    | ((ctx: BootServicesContext<NoInfer<TEnv>, NoInfer<TPrepared>, NoInfer<TServices>>) => TMounted | Promise<TMounted>)
    | undefined;
  readonly preloadRoute?:
    | ((ctx: BootMountContext<NoInfer<TEnv>, NoInfer<TPrepared>, NoInfer<TServices>, NoInfer<TMounted>>) => void | Promise<void>)
    | undefined;
  readonly start?:
    | ((ctx: BootMountContext<NoInfer<TEnv>, NoInfer<TPrepared>, NoInfer<TServices>, NoInfer<TMounted>>) => void | Promise<void>)
    | undefined;
  readonly dispose?:
    | ((ctx: BootDisposeContext<NoInfer<TEnv>, NoInfer<TPrepared>, NoInfer<TServices>, NoInfer<TMounted>>) => void | Promise<void>)
    | undefined;
  readonly onPhase?: ((entry: BootTraceEntry) => void) | undefined;
  readonly pageHideTarget?: PageHideTargetLike | null | undefined;
  readonly now?: (() => number) | undefined;
} & PhaseStepOption<'env', TEnv> &
  PhaseStepOption<'prepare', TPrepared> &
  PhaseStepOption<'services', TServices> &
  PhaseStepOption<'mount', TMounted>;

/** Handle returned after `pipeline.boot()` completes. */
export interface SpaBootHandle<TEnv, TPrepared, TServices, TMounted> {
  readonly env: TEnv;
  readonly prepared: TPrepared;
  readonly services: TServices;
  readonly mounted: TMounted;
  readonly onDispose: (fn: DisposeCallback) => void;
  readonly track: <T extends BootDisposable>(resource: T) => T;
  readonly getBootTrace: () => readonly BootTraceEntry[];
  readonly isDisposed: () => boolean;
  readonly dispose: () => Promise<void>;
}

/** Configured SPA boot pipeline ready to execute `boot()`. */
export interface SpaBootPipeline<TEnv, TPrepared, TServices, TMounted> {
  readonly boot: () => Promise<SpaBootHandle<TEnv, TPrepared, TServices, TMounted>>;
  readonly getBootTrace: () => readonly BootTraceEntry[];
  readonly dispose: () => Promise<void>;
}
