import type { HydrationReadinessState, RouteTransitionPhase } from './types.ts';

/** Frozen runtime enum-object for Custom Element overlay/shell hydration readiness states. */
export const HYDRATION_READINESS_STATE = /*#__PURE__*/ Object.freeze({
  UNHYDRATED: 'unhydrated',
  HYDRATING: 'hydrating',
  READY: 'ready',
  DISMISSED: 'dismissed',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `HydrationReadinessState`. */
export const isHydrationReadinessState = (value: unknown): value is HydrationReadinessState =>
  typeof value === 'string' &&
  (value === HYDRATION_READINESS_STATE.UNHYDRATED ||
    value === HYDRATION_READINESS_STATE.HYDRATING ||
    value === HYDRATION_READINESS_STATE.READY ||
    value === HYDRATION_READINESS_STATE.DISMISSED);

/** Frozen runtime enum-object for atomic route-transition lifecycle phases. */
export const ROUTE_TRANSITION_PHASE = /*#__PURE__*/ Object.freeze({
  IDLE: 'idle',
  PREFETCHING: 'prefetching',
  LOADING_DELAYED: 'loading-delayed',
  COMMITTING: 'committing',
  ERROR: 'error',
} as const);

/** Runtime type guard validating whether an unknown value is a canonical `RouteTransitionPhase`. */
export const isRouteTransitionPhase = (value: unknown): value is RouteTransitionPhase =>
  typeof value === 'string' &&
  (value === ROUTE_TRANSITION_PHASE.IDLE ||
    value === ROUTE_TRANSITION_PHASE.PREFETCHING ||
    value === ROUTE_TRANSITION_PHASE.LOADING_DELAYED ||
    value === ROUTE_TRANSITION_PHASE.COMMITTING ||
    value === ROUTE_TRANSITION_PHASE.ERROR);
