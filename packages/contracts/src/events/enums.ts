import type { EventBusMethod } from './types.ts';

/** Frozen runtime enum-object for structural `EventBus` dispatch and subscription methods. */
export const EVENT_BUS_METHOD = /*#__PURE__*/ Object.freeze({
  EMIT: 'emit',
  ON: 'on',
  OFF: 'off',
  ONCE: 'once',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `EventBusMethod`. */
export const isEventBusMethod = (value: unknown): value is EventBusMethod =>
  typeof value === 'string' &&
  (value === EVENT_BUS_METHOD.EMIT ||
    value === EVENT_BUS_METHOD.ON ||
    value === EVENT_BUS_METHOD.OFF ||
    value === EVENT_BUS_METHOD.ONCE);
