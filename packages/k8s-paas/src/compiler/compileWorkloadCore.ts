import type { WorkloadContainerSpec, WorkloadProbeSpec } from '../types.ts';
import type { K8sCompileContext, K8sManifestObject } from './types.ts';

const DEFAULT_RUN_AS_UID = 65532;

const buildHttpProbe = (probe: WorkloadProbeSpec): Record<string, unknown> => ({
  httpGet: { path: probe.path, port: probe.port },
  ...(probe.initialDelaySeconds !== undefined ? { initialDelaySeconds: probe.initialDelaySeconds } : {}),
  ...(probe.periodSeconds !== undefined ? { periodSeconds: probe.periodSeconds } : {}),
  ...(probe.timeoutSeconds !== undefined ? { timeoutSeconds: probe.timeoutSeconds } : {}),
  ...(probe.failureThreshold !== undefined ? { failureThreshold: probe.failureThreshold } : {}),
});

const buildContainerEntry = (name: string, container: WorkloadContainerSpec, ctx: K8sCompileContext): Record<string, unknown> => {
  const mergedEnv: Record<string, string> = { ...ctx.spec.variables, ...container.variables };
  const env = Object.keys(mergedEnv)
    .sort()
    .map((envName) => ({ name: envName, value: mergedEnv[envName] }));

  return {
    name,
    image: container.image,
    imagePullPolicy: 'IfNotPresent',
    ...(container.command ? { command: [...container.command] } : {}),
    ...(container.args ? { args: [...container.args] } : {}),
    ...(env.length > 0 ? { env } : {}),
    ports: ctx.containerPorts.map((p) => ({
      name: p.name,
      containerPort: p.port,
      protocol: p.protocol,
    })),
    resources: container.resources,
    livenessProbe: buildHttpProbe(container.livenessProbe),
    readinessProbe: buildHttpProbe(container.readinessProbe),
    ...(container.startupProbe ? { startupProbe: buildHttpProbe(container.startupProbe) } : {}),
    securityContext: {
      allowPrivilegeEscalation: false,
      capabilities: { drop: ['ALL'] },
      readOnlyRootFilesystem: true,
      runAsGroup: DEFAULT_RUN_AS_UID,
      runAsNonRoot: true,
      runAsUser: DEFAULT_RUN_AS_UID,
      seccompProfile: { type: 'RuntimeDefault' },
    },
    volumeMounts: [{ name: 'tmp', mountPath: '/tmp' }],
  };
};

/** Emits a hardened `apps/v1` `Deployment` with restricted PodSecurity context. */
export const buildDeploymentManifest = (ctx: K8sCompileContext): K8sManifestObject => {
  const replicas = ctx.spec.autoscaling?.minReplicas ?? 1;
  const containers = Object.keys(ctx.spec.containers)
    .sort()
    .flatMap((name) => {
      const container = ctx.spec.containers[name];
      return container ? [buildContainerEntry(name, container, ctx)] : [];
    });

  return {
    apiVersion: 'apps/v1',
    kind: 'Deployment',
    metadata: {
      name: ctx.workloadName,
      namespace: ctx.namespace,
      labels: ctx.labels,
      ...(ctx.spec.metadata.annotations ? { annotations: ctx.spec.metadata.annotations } : {}),
    },
    spec: {
      replicas,
      revisionHistoryLimit: 3,
      selector: { matchLabels: ctx.selectorLabels },
      strategy: {
        type: 'RollingUpdate',
        rollingUpdate: {
          maxSurge: ctx.spec.rollout?.maxSurge ?? 1,
          maxUnavailable: ctx.spec.rollout?.maxUnavailable ?? 0,
        },
      },
      template: {
        metadata: {
          labels: { ...ctx.labels, ...ctx.selectorLabels },
        },
        spec: {
          automountServiceAccountToken: false,
          containers,
          securityContext: {
            fsGroup: DEFAULT_RUN_AS_UID,
            runAsGroup: DEFAULT_RUN_AS_UID,
            runAsNonRoot: true,
            runAsUser: DEFAULT_RUN_AS_UID,
            seccompProfile: { type: 'RuntimeDefault' },
          },
          volumes: [{ name: 'tmp', emptyDir: { sizeLimit: '64Mi' } }],
        },
      },
    },
  };
};
