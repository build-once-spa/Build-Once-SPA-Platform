import type { EnvTier } from '../env/index.ts';
import type { EventBus } from '../events/index.ts';
import type { LoggerLike } from '../logging/index.ts';

/** Runtime services and context injected into plugins during lifecycle setup. */
export interface PluginContext<TServices = Readonly<Record<string, unknown>>> {
  readonly envTier?: EnvTier;
  readonly logger?: LoggerLike;
  readonly events?: EventBus;
  readonly services?: TServices;
}

/** Structural plugin module contract with deterministic setup and optional teardown. */
export interface PluginLifecycle<TContext = PluginContext> {
  readonly id: string;
  readonly version?: string;
  setup(context: TContext): void | Promise<void>;
  teardown?(): void | Promise<void>;
}

/** Structural registry managing plugin registration, lookup, and enumeration. */
export interface PluginRegistry<TPlugin extends PluginLifecycle<never> = PluginLifecycle> {
  register(plugin: TPlugin): void;
  unregister?(id: string): boolean;
  get(id: string): TPlugin | undefined;
  list(): readonly TPlugin[];
}
