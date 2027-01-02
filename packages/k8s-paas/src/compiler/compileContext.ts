import type { ResolvedWorkloadOverlay } from '../channelOverlay.ts';
import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import type { WorkloadSpec } from '../types.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import {
  DEFAULT_K8S_CONTAINER_PORT,
  K8S_CORE_API_VERSION,
  WORKLOAD_SERVICE_PROTOCOL,
} from '../workloadEnums.ts';
import { isPlainRecord, isValidDnsLabel } from '../validatePrimitives.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import { assertValidWorkloadSpec } from '../workloadValidate.ts';
import type { CompileK8sManifestsOptions, K8sCompileContext, K8sManifestObject } from './types.ts';

const isResolvedOverlay = (input: WorkloadSpec | ResolvedWorkloadOverlay): input is ResolvedWorkloadOverlay => {
  return isPlainRecord(input) && 'spec' in input && 'channel' in input && 'port' in input;
};

const resolvePorts = (
  spec: WorkloadSpec,
): readonly { readonly name: string; readonly port: number; readonly protocol: 'TCP' | 'UDP' }[] => {
  if (spec.service) {
    return Object.keys(spec.service.ports)
      .sort()
      .map((name) => {
        const entry = spec.service?.ports[name];
        return {
          name,
          port: entry?.targetPort ?? entry?.port ?? DEFAULT_K8S_CONTAINER_PORT,
          protocol: entry?.protocol ?? WORKLOAD_SERVICE_PROTOCOL.TCP,
        };
      });
  }

  const firstContainerName = Object.keys(spec.containers).sort()[0];
  const firstContainer = firstContainerName ? spec.containers[firstContainerName] : undefined;
  const fallbackPort = firstContainer?.readinessProbe.port ?? DEFAULT_K8S_CONTAINER_PORT;

  return [{ name: 'http', port: fallbackPort, protocol: WORKLOAD_SERVICE_PROTOCOL.TCP }];
};

/** Validates input and resolves deterministic compilation context. */
export const resolveCompileContext = (
  input: WorkloadSpec | ResolvedWorkloadOverlay,
  options: CompileK8sManifestsOptions = {},
): K8sCompileContext => {
  const rawSpec = isResolvedOverlay(input) ? input.spec : input;
  const channel = options.channel ?? (isResolvedOverlay(input) ? input.channel : 'prod');
  const environment = options.environment ?? (isResolvedOverlay(input) ? input.environment : 'default');

  const spec = assertValidWorkloadSpec(rawSpec, {
    channel,
    ...(options.allowMutableInLocal !== undefined ? { allowMutableInLocal: options.allowMutableInLocal } : {}),
  });

  const namespace = options.namespace ?? spec.metadata.namespace ?? 'default';
  if (!isValidDnsLabel(namespace)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, `Invalid Kubernetes namespace "${namespace}".`);
  }

  const workloadName = spec.metadata.name;
  const gatewayNamespace = options.gatewayNamespace ?? 'gateway-system';
  const containerPorts = resolvePorts(spec);
  const firstServicePortName = spec.service ? Object.keys(spec.service.ports).sort()[0] : undefined;
  const primaryPort = firstServicePortName
    ? (spec.service?.ports[firstServicePortName]?.port ?? containerPorts[0]?.port ?? DEFAULT_K8S_CONTAINER_PORT)
    : (containerPorts[0]?.port ?? DEFAULT_K8S_CONTAINER_PORT);

  const selectorLabels: Record<string, string> = {
    'app.kubernetes.io/name': workloadName,
  };

  const labels: Record<string, string> = {
    ...spec.metadata.labels,
    'app.kubernetes.io/name': workloadName,
    'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel,
    'build-once-spa.io/channel': channel,
    'build-once-spa.io/environment': environment,
  };

  return {
    spec,
    workloadName,
    namespace,
    channel,
    environment,
    labels,
    selectorLabels,
    primaryPort,
    containerPorts,
    gatewayName: options.gatewayName ?? 'shared-gateway',
    gatewayNamespace,
    gatewaySectionName: options.gatewaySectionName ?? (spec.route?.tls === false ? 'http' : 'https'),
    ingressGatewayNamespace: options.ingressGatewayNamespace ?? gatewayNamespace,
    egressCidrs: [...(options.egressCidrs ?? [])].sort(),
    includeNamespace: options.includeNamespace ?? true,
  };
};

/** Emits a `Namespace` resource with `pod-security.kubernetes.io/enforce: restricted` posture. */
export const buildNamespaceManifest = (ctx: K8sCompileContext): K8sManifestObject => ({
  apiVersion: K8S_CORE_API_VERSION,
  kind: 'Namespace',
  metadata: {
    name: ctx.namespace,
    labels: {
      'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel,
      'pod-security.kubernetes.io/enforce': 'restricted',
      'pod-security.kubernetes.io/enforce-version': 'latest',
      'pod-security.kubernetes.io/audit': 'restricted',
      'pod-security.kubernetes.io/audit-version': 'latest',
      'pod-security.kubernetes.io/warn': 'restricted',
      'pod-security.kubernetes.io/warn-version': 'latest',
    },
  },
});
