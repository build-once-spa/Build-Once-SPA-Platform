import type { K8sManifestObject } from '../compiler/types.ts';
import type { K8sSsaClient, SsaExecutionReport } from '../ssa/types.ts';

/** ResourceQuota bounds stamped onto every ephemeral PR namespace. */
export interface PrNamespaceQuotaSpec {
  readonly cpuRequests?: string;
  readonly memoryRequests?: string;
  readonly cpuLimits?: string;
  readonly memoryLimits?: string;
  readonly pods?: number;
  readonly services?: number;
  readonly persistentVolumeClaims?: number;
}

/** LimitRange defaults and ceilings stamped onto every ephemeral PR namespace. */
export interface PrNamespaceLimitRangeSpec {
  readonly defaultCpuRequest?: string;
  readonly defaultMemoryRequest?: string;
  readonly defaultCpuLimit?: string;
  readonly defaultMemoryLimit?: string;
  readonly maxCpu?: string;
  readonly maxMemory?: string;
}

/** Options controlling `buildEphemeralPrNamespaceBundle`. */
export interface EphemeralPrNamespaceOptions {
  readonly prNumber: number;
  readonly slug?: string;
  readonly ttlSeconds?: number;
  readonly now?: Date | string;
  readonly quota?: PrNamespaceQuotaSpec;
  readonly limitRange?: PrNamespaceLimitRangeSpec;
  readonly labels?: Readonly<Record<string, string>>;
  readonly annotations?: Readonly<Record<string, string>>;
}

/** Generated Kubernetes manifests for an isolated ephemeral PR namespace. */
export interface EphemeralPrNamespaceBundle {
  readonly namespaceName: string;
  readonly prNumber: number;
  readonly slug: string;
  readonly expiresAt: string;
  readonly namespace: K8sManifestObject;
  readonly resourceQuota: K8sManifestObject;
  readonly limitRange: K8sManifestObject;
  readonly resources: readonly K8sManifestObject[];
}

/** Options controlling `provisionEphemeralPrNamespace`. */
export interface ProvisionEphemeralPrNamespaceOptions extends EphemeralPrNamespaceOptions {
  readonly client: K8sSsaClient;
  readonly dryRun?: boolean;
  readonly force?: boolean;
  readonly fieldManager?: string;
}

/** Result returned by `provisionEphemeralPrNamespace`. */
export interface ProvisionEphemeralPrNamespaceResult {
  readonly bundle: EphemeralPrNamespaceBundle;
  readonly ssaReport: SsaExecutionReport;
}
