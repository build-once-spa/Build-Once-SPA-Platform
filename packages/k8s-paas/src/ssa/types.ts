import type { K8sManifestObject } from '../compiler/types.ts';
import type { K8sSsaApplyStatus, SsaExecutionPhase } from './ssaEnums.ts';

export type { K8sSsaApplyStatus, SsaExecutionPhase };

/** Deterministic field-level ownership conflict reported by Kubernetes SSA. */
export interface K8sSsaConflict {
  readonly kind: string;
  readonly name: string;
  readonly namespace?: string;
  readonly field: string;
  readonly currentManager: string;
  readonly message: string;
}

/** Single-resource Server-Side Apply request dispatched through `K8sSsaClient`. */
export interface K8sSsaApplyRequest {
  readonly resource: K8sManifestObject;
  readonly fieldManager: string;
  readonly dryRun: boolean;
  readonly force: boolean;
}

/** Transport-level outcome for a single-resource SSA apply call. */
export interface K8sSsaApplyOutcome {
  readonly status: K8sSsaApplyStatus;
  readonly resourceVersion?: string;
  readonly generation?: number;
  readonly conflicts?: readonly K8sSsaConflict[];
  readonly message?: string;
}

/** Injectable Kubernetes Server-Side Apply transport port (zero cluster dependency in unit tests). */
export interface K8sSsaClient {
  apply(request: K8sSsaApplyRequest): Promise<K8sSsaApplyOutcome>;
}

/** Options controlling `executeSsaApply`. */
export interface SsaExecutorOptions {
  readonly client: K8sSsaClient;
  readonly fieldManager?: string;
  readonly dryRunPreflight?: boolean;
  readonly dryRun?: boolean;
  readonly force?: boolean;
}

/** Per-resource result entry in an SSA execution report. */
export interface SsaResourceReport {
  readonly kind: string;
  readonly name: string;
  readonly namespace?: string;
  readonly phase: SsaExecutionPhase;
  readonly status: K8sSsaApplyStatus;
  readonly conflicts: readonly K8sSsaConflict[];
  readonly message?: string;
}

/** Aggregate deterministic report returned by `executeSsaApply`. */
export interface SsaExecutionReport {
  readonly fieldManager: string;
  readonly dryRunOnly: boolean;
  readonly ok: boolean;
  readonly appliedCount: number;
  readonly unchangedCount: number;
  readonly conflictCount: number;
  readonly errorCount: number;
  readonly conflicts: readonly K8sSsaConflict[];
  readonly results: readonly SsaResourceReport[];
}
