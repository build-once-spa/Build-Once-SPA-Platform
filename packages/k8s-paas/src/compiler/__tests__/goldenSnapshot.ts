import type { WorkloadSpec } from '#k8s-paas/types';
import { WORKLOAD_SPEC_API_VERSION } from '#k8s-paas/workloadSchema';

export const SAMPLE_DIGEST = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

export const createSampleWorkloadSpec = (): WorkloadSpec => ({
  apiVersion: WORKLOAD_SPEC_API_VERSION,
  metadata: { name: 'media-web', namespace: 'media-prod', labels: { team: 'playback' } },
  containers: {
    web: {
      image: `ghcr.io/build-once-spa/media-web@sha256:${SAMPLE_DIGEST}`,
      variables: { LOG_LEVEL: 'info', PORT: '8080' },
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 8080, periodSeconds: 10 },
      readinessProbe: { path: '/readyz', port: 8080, periodSeconds: 5 },
    },
  },
  service: { ports: { http: { port: 80, targetPort: 8080, protocol: 'TCP' } } },
  route: {
    host: 'media.example.com',
    pathPrefix: '/',
    tls: true,
    canaryWeight: 100,
  },
  autoscaling: { minReplicas: 2, maxReplicas: 8, targetCpuUtilization: 75 },
  rollout: { maxSurge: '25%', maxUnavailable: 0 },
});

export const GOLDEN_NAMESPACE_AND_DEPLOYMENT_YAML = `---
apiVersion: v1
kind: Namespace
metadata:
  labels:
    app.kubernetes.io/managed-by: build-once-spa-k8s-paas
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/audit-version: latest
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: latest
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/warn-version: latest
  name: media-prod
---
apiVersion: apps/v1
kind: Deployment
metadata:
  labels:
    app.kubernetes.io/managed-by: build-once-spa-k8s-paas
    app.kubernetes.io/name: media-web
    build-once-spa.io/channel: prod
    build-once-spa.io/environment: default
    team: playback
  name: media-web
  namespace: media-prod
spec:
  replicas: 2
  revisionHistoryLimit: 3
  selector:
    matchLabels:
      app.kubernetes.io/name: media-web
  strategy:
    rollingUpdate:
      maxSurge: "25%"
      maxUnavailable: 0
    type: RollingUpdate
  template:
    metadata:
      labels:
        app.kubernetes.io/managed-by: build-once-spa-k8s-paas
        app.kubernetes.io/name: media-web
        build-once-spa.io/channel: prod
        build-once-spa.io/environment: default
        team: playback
    spec:
      automountServiceAccountToken: false
      containers:
        - env:
            - name: LOG_LEVEL
              value: info
            - name: PORT
              value: "8080"
          image: "ghcr.io/build-once-spa/media-web@sha256:${SAMPLE_DIGEST}"
          imagePullPolicy: IfNotPresent
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 10
          name: web
          ports:
            - containerPort: 8080
              name: http
              protocol: TCP
          readinessProbe:
            httpGet:
              path: /readyz
              port: 8080
            periodSeconds: 5
          resources:
            limits:
              cpu: 500m
              memory: 512Mi
            requests:
              cpu: 100m
              memory: 128Mi
          securityContext:
            allowPrivilegeEscalation: false
            capabilities:
              drop:
                - ALL
            readOnlyRootFilesystem: true
            runAsGroup: 65532
            runAsNonRoot: true
            runAsUser: 65532
            seccompProfile:
              type: RuntimeDefault
          volumeMounts:
            - mountPath: /tmp
              name: tmp
      securityContext:
        fsGroup: 65532
        runAsGroup: 65532
        runAsNonRoot: true
        runAsUser: 65532
        seccompProfile:
          type: RuntimeDefault
      volumes:
        - emptyDir:
            sizeLimit: 64Mi
          name: tmp
`;
