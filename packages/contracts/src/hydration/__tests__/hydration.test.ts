import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  AtomicRouteCommitContract,
  HydrationReadinessGate,
  HydrationReadinessState,
  RouteTransitionPhase,
  ViewSlotGeometryContract,
} from '../index.ts';

describe('@build-once-spa/contracts/hydration', () => {
  it('exposes frozen hydration & route-commit enum-objects/guards and enforces structural types', async () => {
    const runtimeModule = await import('../index.ts');
    assert.deepEqual(
      Object.keys(runtimeModule).sort(),
      [
        'HYDRATION_READINESS_STATE',
        'ROUTE_TRANSITION_PHASE',
        'isHydrationReadinessState',
        'isRouteTransitionPhase',
      ],
    );

    const readiness: HydrationReadinessState = 'ready';
    const gate: HydrationReadinessGate = {
      state: readiness,
      isReady: () => readiness === 'ready',
      markHydrating: () => undefined,
      markReady: () => undefined,
      dismiss: () => undefined,
    };
    const phase: RouteTransitionPhase = 'committing';
    const geometry: ViewSlotGeometryContract = {
      slotSelector: '.sbc-main',
      minBlockSizePx: 480,
      maxCls: 0.05,
      maxFooterJumpPx: 100,
      hideUntilDefined: true,
    };
    const commit: AtomicRouteCommitContract<'home' | 'library', 'nav' | 'detail'> = {
      phase,
      activeRoute: 'home',
      activePanel: 'nav',
      layoutVariant: 'default',
      beginTransition: async () => undefined,
      commitTransition: () => undefined,
    };

    assert.equal(gate.isReady(), true);
    assert.equal(geometry.maxCls, 0.05);
    assert.equal(commit.activeRoute, 'home');
  });
});
