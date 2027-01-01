import type { CompileK8sManifestsOptions, K8sManifestObject } from '../compiler/types.ts';

/** Supported canary health-gate checkpoint kinds. */
export type CanaryGateKind = 'http-health' | 'error-rate' | 'latency-p99' | 'manual-approval';

/** Health-gate checkpoint evaluated before advancing a canary weight step. */
export interface CanaryHealthGate {
  readonly kind: CanaryGateKind;
  readonly description: string;
  readonly maxErrorRatePercent?: number;
  readonly maxP99LatencyMs?: number;
  readonly minSuccessSeconds?: number;
}

/** Validated canary/stable traffic split pair summing to 100. */
export interface CanaryWeightPair {
  readonly canaryWeight: number;
  readonly stableWeight: number;
}

/** Gateway API `HTTPRoute` `backendRefs` entry for weighted canary routing. */
export interface CanaryBackendRef {
  readonly group: '';
  readonly kind: 'Service';
  readonly name: string;
  readonly port: number;
  readonly weight: number;
}

/** Single deterministic step in a Gateway API canary weight-shift plan. */
export interface CanaryWeightStep {
  readonly stepIndex: number;
  readonly label: string;
  readonly canaryWeight: number;
  readonly stableWeight: number;
  readonly backendRefs: readonly CanaryBackendRef[];
  readonly httpRoute: K8sManifestObject;
  readonly yaml: string;
  readonly checkpoints: readonly CanaryHealthGate[];
}

/** Options controlling `planCanaryWeightShift`. */
export interface CanaryPlanOptions {
  readonly steps?: readonly number[];
  readonly stableServiceName?: string;
  readonly canaryServiceName?: string;
  readonly checkpoints?: readonly CanaryHealthGate[];
  readonly compileOptions?: CompileK8sManifestsOptions;
}

/** Complete deterministic Gateway API `HTTPRoute` canary weight-shift plan. */
export interface CanaryWeightShiftPlan {
  readonly workloadName: string;
  readonly namespace: string;
  readonly host: string;
  readonly pathPrefix: string;
  readonly totalSteps: number;
  readonly steps: readonly CanaryWeightStep[];
}
