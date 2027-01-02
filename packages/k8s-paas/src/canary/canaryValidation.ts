import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import type { CanaryWeightPair } from './types.ts';

/** Frozen closed-world map of supported canary health-gate checkpoint kinds. */
export const CANARY_GATE_KIND = Object.freeze({
  HTTP_HEALTH: 'http-health',
  ERROR_RATE: 'error-rate',
  LATENCY_P99: 'latency-p99',
  MANUAL_APPROVAL: 'manual-approval',
} as const);

/** Supported canary health-gate checkpoint kinds. */
export type CanaryGateKind = (typeof CANARY_GATE_KIND)[keyof typeof CANARY_GATE_KIND];

/** Supported canary health-gate checkpoint kinds. */
export const CANARY_GATE_KINDS: readonly CanaryGateKind[] = Object.freeze(Object.values(CANARY_GATE_KIND));

const CANARY_GATE_KIND_SET: ReadonlySet<string> = new Set(CANARY_GATE_KINDS);

/** Type guard for `CanaryGateKind`. */
export const isCanaryGateKind = (value: unknown): value is CanaryGateKind =>
  typeof value === 'string' && CANARY_GATE_KIND_SET.has(value);

/** Validates that `canaryWeight` and `stableWeight` are integers in `[0, 100]` summing to `100`. */
export const validateCanaryWeightPair = (canaryWeight: number, stableWeight: number): CanaryWeightPair => {
  if (
    !Number.isInteger(canaryWeight) ||
    !Number.isInteger(stableWeight) ||
    canaryWeight < 0 ||
    canaryWeight > 100 ||
    stableWeight < 0 ||
    stableWeight > 100 ||
    canaryWeight + stableWeight !== 100
  ) {
    throw new WorkloadSpecError(
      WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
      `Canary (${String(canaryWeight)}) and stable (${String(stableWeight)}) weights must be integers in [0, 100] summing to 100.`,
      [{
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'canary.weights',
        message: 'Weights must be integers summing to 100.',
      }],
    );
  }

  return { canaryWeight, stableWeight };
};

/** Validates that canary progression steps are non-empty, integer percentages in `[0, 100]`, and non-decreasing. */
export const validateCanarySteps = (steps: readonly number[]): readonly number[] => {
  if (steps.length === 0) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Canary plan requires at least one weight step.', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'canary.steps',
        message: 'steps must not be empty.',
      },
    ]);
  }

  let previous = -1;

  for (let i = 0; i < steps.length; i += 1) {
    const weight = steps[i];

    if (weight === undefined || !Number.isInteger(weight) || weight < 0 || weight > 100) {
      throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `Canary weight step [${String(i)}] must be an integer in [0, 100].`, [
        {
          code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
          path: `canary.steps[${String(i)}]`,
          message: 'Expected integer in [0, 100].',
        },
      ]);
    }

    if (weight < previous) {
      throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Canary weight steps must be monotonically non-decreasing.', [
        {
          code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
          path: `canary.steps[${String(i)}]`,
          message: 'Weight cannot decrease.',
        },
      ]);
    }

    previous = weight;
  }

  return steps;
};
