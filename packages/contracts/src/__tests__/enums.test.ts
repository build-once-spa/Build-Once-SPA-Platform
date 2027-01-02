import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ENV_TIER,
  EVENT_BUS_METHOD,
  HYDRATION_READINESS_STATE,
  INVARIANT_RATCHET_MODE,
  isEnvTier,
  isEventBusMethod,
  isHydrationReadinessState,
  isInvariantRatchetMode,
  isLoadTier,
  isLogLevel,
  isRouteTransitionPhase,
  isTelemetrySeverity,
  LINT_MODE,
  LOAD_TIER,
  LOG_LEVEL,
  ROUTE_TRANSITION_PHASE,
  TELEMETRY_SEVERITY,
} from '../index.ts';

describe('@build-once-spa/contracts L0 frozen enum-objects & runtime guards', () => {
  const cases: ReadonlyArray<{
    readonly name: string;
    readonly enumObj: Record<string, string>;
    readonly guard: (value: unknown) => boolean;
    readonly expectedValues: readonly string[];
  }> = [
      {
        name: 'ENV_TIER',
        enumObj: ENV_TIER,
        guard: isEnvTier,
        expectedValues: ['development', 'staging', 'production', 'test'],
      },
      {
        name: 'LOG_LEVEL',
        enumObj: LOG_LEVEL,
        guard: isLogLevel,
        expectedValues: ['debug', 'info', 'warn', 'error'],
      },
      {
        name: 'TELEMETRY_SEVERITY',
        enumObj: TELEMETRY_SEVERITY,
        guard: isTelemetrySeverity,
        expectedValues: ['debug', 'info', 'warn', 'error', 'fatal'],
      },
      {
        name: 'ROUTE_TRANSITION_PHASE',
        enumObj: ROUTE_TRANSITION_PHASE,
        guard: isRouteTransitionPhase,
        expectedValues: ['idle', 'prefetching', 'loading-delayed', 'committing', 'error'],
      },
      {
        name: 'HYDRATION_READINESS_STATE',
        enumObj: HYDRATION_READINESS_STATE,
        guard: isHydrationReadinessState,
        expectedValues: ['unhydrated', 'hydrating', 'ready', 'dismissed'],
      },
      {
        name: 'EVENT_BUS_METHOD',
        enumObj: EVENT_BUS_METHOD,
        guard: isEventBusMethod,
        expectedValues: ['emit', 'on', 'off', 'once'],
      },
      {
        name: 'INVARIANT_RATCHET_MODE',
        enumObj: INVARIANT_RATCHET_MODE,
        guard: isInvariantRatchetMode,
        expectedValues: ['off', 'warn', 'error'],
      },
      {
        name: 'LOAD_TIER',
        enumObj: LOAD_TIER,
        guard: isLoadTier,
        expectedValues: ['critical', 'eager', 'lazy', 'deferred'],
      },
    ];

  for (const { name, enumObj, guard, expectedValues } of cases) {
    it(`freezes ${name} and validates all canonical values while rejecting invalid inputs`, () => {
      assert.equal(Object.isFrozen(enumObj), true);
      assert.deepEqual(Object.values(enumObj), expectedValues);
      for (const val of expectedValues) {
        assert.equal(guard(val), true, `${name} guard should accept ${val}`);
      }
      for (const bad of [
        '',
        'unknown',
        null,
        undefined,
        42,
        {},
        [],
      ]) {
        assert.equal(guard(bad), false, `${name} guard should reject ${String(bad)}`);
      }
    });
  }

  it('aliases LINT_MODE directly to INVARIANT_RATCHET_MODE', () => {
    assert.strictEqual(LINT_MODE, INVARIANT_RATCHET_MODE);
  });
});
