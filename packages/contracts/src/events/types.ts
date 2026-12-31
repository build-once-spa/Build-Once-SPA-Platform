import type { EVENT_BUS_METHOD } from './enums.ts';

/** Canonical `EventBus` dispatch and subscription method names. */
export type EventBusMethod = (typeof EVENT_BUS_METHOD)[keyof typeof EVENT_BUS_METHOD];

/** Idempotent cleanup callback returned by event subscriptions. */
export type EventUnsubscribe = () => void;

/** Typed event listener invoked with the published event detail payload. */
export type EventHandler<TPayload = unknown> = (payload: TPayload) => void;

/** Typed structural event bus compatible with browser, worker, and router emitters. */
export interface EventBus<TEvents extends Record<string, unknown> = Record<string, unknown>> {
  emit<K extends keyof TEvents & string>(type: K, detail: TEvents[K]): unknown;
  on?<K extends keyof TEvents & string>(type: K, handler: EventHandler<TEvents[K]>): EventUnsubscribe;
  off?<K extends keyof TEvents & string>(type: K, handler: EventHandler<TEvents[K]>): void;
  once?<K extends keyof TEvents & string>(type: K, handler: EventHandler<TEvents[K]>): EventUnsubscribe;
}
