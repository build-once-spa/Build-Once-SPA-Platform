import type { K8sNamespacePhase, ReaperDecisionAction } from './reaperEnums.ts';

export type { K8sNamespacePhase, ReaperDecisionAction };

/** Resource usage snapshot attached to a namespace record for reclaimed-resource reporting. */
export interface NamespaceResourceUsage {
  readonly cpuRequests?: string;
  readonly memoryRequests?: string;
  readonly pods?: number;
}

/** Cluster namespace metadata observed by the TTL reaper. */
export interface K8sNamespaceRecord {
  readonly name: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly annotations?: Readonly<Record<string, string>>;
  readonly phase?: K8sNamespacePhase;
  readonly resourceUsage?: NamespaceResourceUsage;
}

/** Injectable Kubernetes namespace transport port for the TTL reaper. */
export interface K8sNamespaceReaperClient {
  listNamespaces(labelSelector?: string): Promise<readonly K8sNamespaceRecord[]>;
  deleteNamespace(name: string, options?: { dryRun?: boolean }): Promise<'deleted' | 'not-found' | 'terminating'>;
}

/** Options controlling `reapExpiredPrNamespaces`. */
export interface ReaperOptions {
  readonly client: K8sNamespaceReaperClient;
  readonly now?: Date | string;
  readonly dryRun?: boolean;
  readonly prNumber?: number;
}

/** Per-namespace audit decision emitted by the TTL reaper. */
export interface ReaperNamespaceDecision {
  readonly namespace: string;
  readonly prNumber?: number;
  readonly expiresAt?: string;
  readonly action: ReaperDecisionAction;
  readonly reason: string;
  readonly reclaimed?: NamespaceResourceUsage;
}

/** Aggregate reclaimed-resources summary emitted by `reapExpiredPrNamespaces`. */
export interface ReclaimedResourcesSummary {
  readonly totalPods: number;
  readonly cpuRequests: readonly string[];
  readonly memoryRequests: readonly string[];
}

/** Structured report emitted by `reapExpiredPrNamespaces`. */
export interface ReaperReport {
  readonly evaluatedAt: string;
  readonly dryRun: boolean;
  readonly scannedCount: number;
  readonly expiredCount: number;
  readonly deletedCount: number;
  readonly skippedCount: number;
  readonly reclaimedNamespaces: readonly string[];
  readonly reclaimedResources: ReclaimedResourcesSummary;
  readonly decisions: readonly ReaperNamespaceDecision[];
}
