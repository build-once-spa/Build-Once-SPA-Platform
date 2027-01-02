import type {
  WorkloadApiVersion,
  WorkloadServiceProtocol,
  WorkloadSpec,
  WorkloadStringMap,
} from '../types.ts';

/** Canonical Kubernetes resource metadata block. */
export interface K8sResourceMetadata {
  readonly name: string;
  readonly namespace?: string;
  readonly labels?: WorkloadStringMap;
  readonly annotations?: WorkloadStringMap;
}

/** Canonical Kubernetes resource object emitted by the deterministic manifest compiler. */
export interface K8sManifestObject {
  readonly apiVersion: string;
  readonly kind: string;
  readonly metadata: K8sResourceMetadata;
  readonly [key: string]: unknown;
}

/** Options controlling `compileK8sManifests`. */
export interface CompileK8sManifestsOptions {
  /** Release channel (`local`, `dev`, `staging`, `prod`, `pr-<n>`). Defaults to `'prod'` or overlay channel. */
  readonly channel?: string;
  /** Environment name. Defaults to `'default'` or overlay environment. */
  readonly environment?: string;
  /** Kubernetes namespace override. Defaults to `spec.metadata.namespace ?? 'default'`. */
  readonly namespace?: string;
  /** Gateway API `Gateway` resource name for `HTTPRoute.spec.parentRefs`. Defaults to `'shared-gateway'`. */
  readonly gatewayName?: string;
  /** Gateway API `Gateway` namespace for `HTTPRoute.spec.parentRefs`. Defaults to `'gateway-system'`. */
  readonly gatewayNamespace?: string;
  /** Optional `Gateway` listener `sectionName` (defaults to `'https'` when `route.tls !== false`). */
  readonly gatewaySectionName?: string;
  /** Namespace label value allowed to send ingress traffic in `NetworkPolicy`. Defaults to `gatewayNamespace`. */
  readonly ingressGatewayNamespace?: string;
  /** Explicit CIDR blocks allowed for `NetworkPolicy` egress (e.g. `['10.0.0.0/8']`). */
  readonly egressCidrs?: readonly string[];
  /** Emit a `Namespace` manifest with `pod-security.kubernetes.io/enforce: restricted` labels. Defaults to `true`. */
  readonly includeNamespace?: boolean;
  /** Allow mutable image tags when `channel === 'local'`. */
  readonly allowMutableInLocal?: boolean;
}

/** Resolved compilation context shared across Kubernetes resource builders. */
export interface K8sCompileContext {
  readonly spec: WorkloadSpec;
  readonly workloadName: string;
  readonly namespace: string;
  readonly channel: string;
  readonly environment: string;
  readonly labels: WorkloadStringMap;
  readonly selectorLabels: WorkloadStringMap;
  readonly primaryPort: number;
  readonly containerPorts: readonly { readonly name: string; readonly port: number; readonly protocol: WorkloadServiceProtocol }[];
  readonly gatewayName: string;
  readonly gatewayNamespace: string;
  readonly gatewaySectionName: string | undefined;
  readonly ingressGatewayNamespace: string;
  readonly egressCidrs: readonly string[];
  readonly includeNamespace: boolean;
}

/** Deterministic output of `compileK8sManifests`. */
export interface CompiledK8sManifests {
  readonly apiVersion: WorkloadApiVersion;
  readonly workloadName: string;
  readonly namespace: string;
  readonly channel: string;
  readonly environment: string;
  readonly resources: readonly K8sManifestObject[];
  readonly byKind: Readonly<Record<string, readonly K8sManifestObject[]>>;
  readonly yaml: string;
  readonly json: string;
}
