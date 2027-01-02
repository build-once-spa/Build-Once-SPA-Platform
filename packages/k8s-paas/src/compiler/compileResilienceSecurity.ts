import { WORKLOAD_SERVICE_PROTOCOL } from '../workloadEnums.ts';
import type { K8sCompileContext, K8sManifestObject } from './types.ts';

/** Emits an `autoscaling/v2` `HorizontalPodAutoscaler` when `spec.autoscaling` is defined. */
export const buildHpaManifest = (ctx: K8sCompileContext): K8sManifestObject | undefined => {
  const scaling = ctx.spec.autoscaling;
  if (!scaling) return undefined;

  const metrics: Record<string, unknown>[] = [];

  if (scaling.targetCpuUtilization !== undefined) {
    metrics.push({
      type: 'Resource',
      resource: {
        name: 'cpu',
        target: { type: 'Utilization', averageUtilization: scaling.targetCpuUtilization },
      },
    });
  }

  if (scaling.targetMemoryUtilization !== undefined) {
    metrics.push({
      type: 'Resource',
      resource: {
        name: 'memory',
        target: { type: 'Utilization', averageUtilization: scaling.targetMemoryUtilization },
      },
    });
  }

  if (metrics.length === 0) {
    metrics.push({
      type: 'Resource',
      resource: {
        name: 'cpu',
        target: { type: 'Utilization', averageUtilization: 80 },
      },
    });
  }

  return {
    apiVersion: 'autoscaling/v2',
    kind: 'HorizontalPodAutoscaler',
    metadata: {
      name: ctx.workloadName,
      namespace: ctx.namespace,
      labels: ctx.labels,
    },
    spec: {
      scaleTargetRef: {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        name: ctx.workloadName,
      },
      minReplicas: scaling.minReplicas,
      maxReplicas: scaling.maxReplicas,
      metrics,
    },
  };
};

/** Emits a `policy/v1` `PodDisruptionBudget` protecting availability during voluntary disruptions. */
export const buildPdbManifest = (ctx: K8sCompileContext): K8sManifestObject => {
  const minReplicas = ctx.spec.autoscaling?.minReplicas ?? 1;
  const budget = minReplicas >= 2 ? { minAvailable: minReplicas - 1 } : { maxUnavailable: 1 };

  return {
    apiVersion: 'policy/v1',
    kind: 'PodDisruptionBudget',
    metadata: {
      name: ctx.workloadName,
      namespace: ctx.namespace,
      labels: ctx.labels,
    },
    spec: {
      ...budget,
      selector: { matchLabels: ctx.selectorLabels },
    },
  };
};

/** Emits a default-deny `networking.k8s.io/v1` `NetworkPolicy` with explicit ingress/egress allow rules. */
export const buildNetworkPolicyManifest = (ctx: K8sCompileContext): K8sManifestObject => {
  const ingressPorts = ctx.containerPorts.map((p) => ({ port: p.port, protocol: p.protocol }));
  const egressRules: Record<string, unknown>[] = [
    {
      to: [{ namespaceSelector: { matchLabels: { 'kubernetes.io/metadata.name': 'kube-system' } } }],
      ports: [
        { protocol: WORKLOAD_SERVICE_PROTOCOL.UDP, port: 53 },
        { protocol: WORKLOAD_SERVICE_PROTOCOL.TCP, port: 53 },
      ],
    },
  ];

  for (const cidr of ctx.egressCidrs) {
    egressRules.push({
      to: [{ ipBlock: { cidr } }],
    });
  }

  return {
    apiVersion: 'networking.k8s.io/v1',
    kind: 'NetworkPolicy',
    metadata: {
      name: `${ctx.workloadName}-default-deny`,
      namespace: ctx.namespace,
      labels: ctx.labels,
    },
    spec: {
      podSelector: { matchLabels: ctx.selectorLabels },
      policyTypes: ['Ingress', 'Egress'],
      ingress: [
        {
          from: [
            {
              namespaceSelector: {
                matchLabels: { 'kubernetes.io/metadata.name': ctx.ingressGatewayNamespace },
              },
            },
          ],
          ports: ingressPorts,
        },
      ],
      egress: egressRules,
    },
  };
};
