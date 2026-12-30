# `@build-once-spa/k8s-paas`

**Score.dev-aligned `WorkloadSpec` schema, fail-closed validator, `#390` release-channel overlay merger, and immutable OCI digest policy implementing `ContainerWorkloadPort` (`engineering-rfcs#151`).**

## Why This Package Exists

Application teams deploying containers across managed L4 PaaS targets (Cloud Run, ECS Fargate, Azure Container Apps) and L3 Kubernetes clusters need a single, vendor-neutral workload contract. `@build-once-spa/k8s-paas` prevents Kubernetes `PodSpec`/`Deployment`/`HTTPRoute` boilerplate and mutable `:latest` tags from leaking into application repositories.

## Quick Start

```ts
import {
  WORKLOAD_SPEC_API_VERSION,
  mergeWorkloadChannelOverlay,
  validateWorkloadSpec,
} from '@build-once-spa/k8s-paas';

const base = {
  apiVersion: WORKLOAD_SPEC_API_VERSION,
  metadata: { name: 'media-web' },
  containers: {
    web: {
      image: 'ghcr.io/build-once-spa/media-web@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      resources: {
        requests: { cpu: '100m', memory: '128Mi' },
        limits: { cpu: '500m', memory: '512Mi' },
      },
      livenessProbe: { path: '/healthz', port: 8080 },
      readinessProbe: { path: '/readyz', port: 8080 },
    },
  },
};

const { port } = validateWorkloadSpec(base, { channel: 'prod' });
const staged = mergeWorkloadChannelOverlay(
  { base, channels: { staging: { autoscaling: { minReplicas: 1, maxReplicas: 4 } } } },
  { channel: 'staging' },
);
```

## Documentation

- [WorkloadSpec & OCI Digest Policy](./docs/workload-spec-and-digests.md)
- [Deterministic Manifest Compiler](./docs/manifest-compiler.md)
- [Architecture & Trade-Offs](./docs/architecture-and-tradeoffs.md)
