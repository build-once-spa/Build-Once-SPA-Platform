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

/** Helpers passed to each boot phase for registering LIFO cleanup callbacks. */
export interface BootStepHelpers {
  readonly onDispose: (fn: DisposeCallback) => void;
}

/** Accumulated typed context available after `env` completes. */
export interface BootEnvContext<TEnv> extends BootStepHelpers {
  readonly env: TEnv | undefined;
}

/** Accumulated typed context available after `prepare` completes. */
export interface BootPrepareContext<TEnv, TPrepared> extends BootEnvContext<TEnv> {
  readonly prepared: TPrepared | undefined;
}

/** Accumulated typed context available after `services` completes. */
export interface BootServicesContext<TEnv, TPrepared, TServices>
  extends BootPrepareContext<TEnv, TPrepared> {
  readonly services: TServices | undefined;
}

/** Accumulated typed context available after `mount` completes. */
export interface BootMountContext<TEnv, TPrepared, TServices, TMounted>
  extends BootServicesContext<TEnv, TPrepared, TServices> {
  readonly mounted: TMounted | undefined;
}

/** Partial context passed to the optional `dispose` hook. */
export interface BootDisposeContext<TEnv, TPrepared, TServices, TMounted> {
  readonly env: TEnv | undefined;
  readonly prepared: TPrepared | undefined;
  readonly services: TServices | undefined;
  readonly mounted: TMounted | undefined;
}

/** Configuration options for `createSpaBootPipeline`. */
export interface SpaBootPipelineOptions<
  TEnv = undefined,
  TPrepared = undefined,
  TServices = undefined,
  TMounted = undefined,
> {
  readonly env?: ((helpers: BootStepHelpers) => TEnv | Promise<TEnv>) | undefined;
  readonly prepare?: ((ctx: BootEnvContext<TEnv>) => TPrepared | Promise<TPrepared>) | undefined;
  readonly services?:
    | ((ctx: BootPrepareContext<TEnv, TPrepared>) => TServices | Promise<TServices>)
    | undefined;
  readonly mount?:
    | ((ctx: BootServicesContext<TEnv, TPrepared, TServices>) => TMounted | Promise<TMounted>)
    | undefined;
  readonly preloadRoute?:
    | ((ctx: BootMountContext<TEnv, TPrepared, TServices, TMounted>) => void | Promise<void>)
    | undefined;
  readonly start?:
    | ((ctx: BootMountContext<TEnv, TPrepared, TServices, TMounted>) => void | Promise<void>)
    | undefined;
  readonly dispose?:
    | ((ctx: BootDisposeContext<TEnv, TPrepared, TServices, TMounted>) => void | Promise<void>)
    | undefined;
  readonly onPhase?: ((entry: BootTraceEntry) => void) | undefined;
  readonly pageHideTarget?: PageHideTargetLike | null | undefined;
  readonly now?: (() => number) | undefined;
}

/** Handle returned after `pipeline.boot()` completes. */
export interface SpaBootHandle<TEnv, TPrepared, TServices, TMounted> {
  readonly env: TEnv | undefined;
  readonly prepared: TPrepared | undefined;
  readonly services: TServices | undefined;
  readonly mounted: TMounted | undefined;
  readonly onDispose: (fn: DisposeCallback) => void;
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
