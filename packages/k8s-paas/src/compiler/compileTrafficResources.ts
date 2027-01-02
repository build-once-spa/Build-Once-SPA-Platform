import { K8S_CORE_API_VERSION, WORKLOAD_SERVICE_PROTOCOL } from '../workloadEnums.ts';
import type { K8sCompileContext, K8sManifestObject } from './types.ts';

/** Emits a `v1` `Service` (`ClusterIP`) routing to the workload's sorted port bindings. */
export const buildServiceManifest = (ctx: K8sCompileContext): K8sManifestObject => {
  const ports = ctx.spec.service
    ? Object.keys(ctx.spec.service.ports)
      .sort()
      .flatMap((name) => {
        const entry = ctx.spec.service?.ports[name];
        if (!entry) return [];
        return [
          {
            name,
            port: entry.port,
            targetPort: entry.targetPort ?? entry.port,
            protocol: entry.protocol ?? WORKLOAD_SERVICE_PROTOCOL.TCP,
          },
        ];
      })
    : [
      {
        name: 'http',
        port: ctx.primaryPort,
        targetPort: ctx.primaryPort,
        protocol: WORKLOAD_SERVICE_PROTOCOL.TCP,
      },
    ];

  return {
    apiVersion: K8S_CORE_API_VERSION,
    kind: 'Service',
    metadata: {
      name: ctx.workloadName,
      namespace: ctx.namespace,
      labels: ctx.labels,
    },
    spec: {
      type: 'ClusterIP',
      selector: ctx.selectorLabels,
      ports,
    },
  };
};

/** Emits a Gateway API `gateway.networking.k8s.io/v1` `HTTPRoute` when `spec.route` is defined. */
export const buildHttpRouteManifest = (ctx: K8sCompileContext): K8sManifestObject | undefined => {
  const route = ctx.spec.route;
  if (!route) return undefined;

  const weight = route.canaryWeight ?? ctx.spec.rollout?.canaryWeight ?? 100;
  const parentRef: Record<string, unknown> = {
    group: 'gateway.networking.k8s.io',
    kind: 'Gateway',
    name: ctx.gatewayName,
    namespace: ctx.gatewayNamespace,
    ...(ctx.gatewaySectionName ? { sectionName: ctx.gatewaySectionName } : {}),
  };

  const annotations: Record<string, string> = {};
  if (route.corsAllowOrigins && route.corsAllowOrigins.length > 0) {
    annotations['build-once-spa.io/cors-allow-origins'] = [...route.corsAllowOrigins].sort().join(',');
  }
  if (route.splitCacheHeaders !== undefined) {
    annotations['build-once-spa.io/split-cache-headers'] = String(route.splitCacheHeaders);
  }
  if (ctx.spec.preview?.robotsNoIndex) {
    annotations['build-once-spa.io/robots-noindex'] = 'true';
  }

  return {
    apiVersion: 'gateway.networking.k8s.io/v1',
    kind: 'HTTPRoute',
    metadata: {
      name: ctx.workloadName,
      namespace: ctx.namespace,
      labels: ctx.labels,
      ...(Object.keys(annotations).length > 0 ? { annotations } : {}),
    },
    spec: {
      parentRefs: [parentRef],
      hostnames: [route.host],
      rules: [
        {
          matches: [
            {
              path: {
                type: 'PathPrefix',
                value: route.pathPrefix,
              },
            },
          ],
          backendRefs: [
            {
              group: '',
              kind: 'Service',
              name: ctx.workloadName,
              port: ctx.primaryPort,
              weight,
            },
          ],
        },
      ],
    },
  };
};
