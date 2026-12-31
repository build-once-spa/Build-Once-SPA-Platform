import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HYDRATION_READINESS_STATE,
  isHydrationReadinessState,
  isRouteTransitionPhase,
  ROUTE_TRANSITION_PHASE,
} from '../enums.ts';

describe('@build-once-spa/contracts/hydration enums', () => {
  it('freezes hydration and route-transition enums and validates values', () => {
    assert.equal(Object.isFrozen(HYDRATION_READINESS_STATE), true);
    assert.equal(Object.isFrozen(ROUTE_TRANSITION_PHASE), true);
    assert.equal(isHydrationReadinessState(HYDRATION_READINESS_STATE.READY), true);
    assert.equal(isRouteTransitionPhase(ROUTE_TRANSITION_PHASE.COMMITTING), true);
    assert.equal(isHydrationReadinessState('unknown'), false);
    assert.equal(isRouteTransitionPhase('unknown'), false);
  });
});
