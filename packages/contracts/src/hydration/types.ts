import type { HYDRATION_READINESS_STATE, ROUTE_TRANSITION_PHASE } from './enums.ts';

/** Lifecycle readiness states for deferred or gated Custom Element overlays and shell panels. */
export type HydrationReadinessState = (typeof HYDRATION_READINESS_STATE)[keyof typeof HYDRATION_READINESS_STATE];

/** Structural readiness gate preventing unhydrated or empty overlay/banner DOM writes. */
export interface HydrationReadinessGate {
  readonly state: HydrationReadinessState;
  readonly isReady: () => boolean;
  readonly markHydrating?: () => void;
  readonly markReady?: () => void;
  readonly dismiss?: () => void;
}

/** Atomic route-transition lifecycle phases before synchronous DOM attribute commit. */
export type RouteTransitionPhase = (typeof ROUTE_TRANSITION_PHASE)[keyof typeof ROUTE_TRANSITION_PHASE];

/** Layout stability and containment geometry invariants for primary SPA view-host slots. */
export interface ViewSlotGeometryContract {
  readonly slotSelector: string;
  readonly minBlockSizePx: number;
  readonly maxCls: number;
  readonly maxFooterJumpPx: number;
  readonly hideUntilDefined: boolean;
}

/** Structural contract ensuring route attributes commit synchronously only after async data/chunk resolution. */
export interface AtomicRouteCommitContract<TRoute = string, TPanel = string> {
  readonly phase: RouteTransitionPhase;
  readonly activeRoute: TRoute;
  readonly activePanel?: TPanel;
  readonly layoutVariant?: string;
  readonly beginTransition: (nextRoute: TRoute) => Promise<void>;
  readonly commitTransition: (nextRoute: TRoute, panel?: TPanel, layoutVariant?: string) => void;
}
